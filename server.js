const express = require("express");
const path = require("path");
const { Readable } = require("node:stream");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const TIKWM_ENDPOINT = "https://www.tikwm.com/api/";

// Only these hosts can be fetched through /api/download, so this server never
// turns into an open proxy for arbitrary URLs.
const ALLOWED_DOWNLOAD_HOSTS = [/(^|\.)tikwm\.com$/, /tiktokcdn/i, /tiktokv\.com$/, /ibyteimg\.com$/];

function isAllowedDownloadUrl(rawUrl) {
  try {
    const { hostname, protocol } = new URL(rawUrl);
    return protocol === "https:" && ALLOWED_DOWNLOAD_HOSTS.some((pattern) => pattern.test(hostname));
  } catch {
    return false;
  }
}

function absoluteTikwmUrl(maybeRelative) {
  if (!maybeRelative) return null;
  return maybeRelative.startsWith("http") ? maybeRelative : `https://www.tikwm.com${maybeRelative}`;
}

function sanitizeFilename(name) {
  if (!name) return "tiktok";
  const cleaned = name.replace(/[^\w\- ]+/g, "").trim().slice(0, 60);
  return cleaned || "tiktok";
}

// Step 1: resolve a TikTok link to its no-watermark video URL + metadata.
app.post("/api/info", async (req, res) => {
  const { url } = req.body || {};
  if (!url || typeof url !== "string" || !url.includes("tiktok.com")) {
    return res.status(400).json({ error: "Donne un lien TikTok valide." });
  }

  try {
    const response = await fetch(`${TIKWM_ENDPOINT}?url=${encodeURIComponent(url)}&hd=1`, {
      headers: { Referer: "https://www.tikwm.com/" },
    });
    const payload = await response.json();

    if (payload.code !== 0 || !payload.data) {
      return res.status(502).json({ error: "Vidéo introuvable, privée, ou lien invalide." });
    }

    const data = payload.data;
    const hdUrl = absoluteTikwmUrl(data.hdplay);
    const standardUrl = absoluteTikwmUrl(data.play);
    // Dernier recours : avec le filigrane, seulement si ni la HD ni la version standard
    // sans filigrane ne sont disponibles pour cette vidéo (rare, mais sinon ça échouait).
    const watermarkedUrl = absoluteTikwmUrl(data.wmplay);
    const bestUrl = hdUrl || standardUrl || watermarkedUrl;

    if (!bestUrl) {
      return res.status(502).json({ error: "Aucun lien de téléchargement renvoyé pour cette vidéo." });
    }

    const filename = sanitizeFilename(data.title);
    const toDownloadLink = (src) => (src ? `/api/download?src=${encodeURIComponent(src)}&name=${encodeURIComponent(filename)}` : null);

    res.json({
      title: data.title || "",
      author: data.author?.nickname || data.author?.unique_id || "",
      cover: absoluteTikwmUrl(data.cover),
      duration: data.duration || 0,
      resolution: data.width && data.height ? `${data.width}x${data.height}` : null,
      downloadUrl: toDownloadLink(bestUrl),
      standardUrl: standardUrl && standardUrl !== bestUrl ? toDownloadLink(standardUrl) : null,
      watermarked: bestUrl === watermarkedUrl, // vrai seulement si on est tombe sur le dernier recours
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erreur serveur pendant la récupération de la vidéo." });
  }
});

// Step 2: stream the actual file through our own server (right Referer for TikTok's
// CDN, forces a real filename, works the same in every browser).
app.get("/api/download", async (req, res) => {
  const { src, name } = req.query;
  if (!src || !isAllowedDownloadUrl(src)) {
    return res.status(400).send("Source de téléchargement non autorisée.");
  }

  try {
    const upstream = await fetch(src, { headers: { Referer: "https://www.tikwm.com/" } });
    if (!upstream.ok || !upstream.body) {
      return res.status(502).send("Impossible de récupérer la vidéo depuis la source.");
    }

    res.setHeader("Content-Type", upstream.headers.get("content-type") || "video/mp4");
    res.setHeader("Content-Disposition", `attachment; filename="${sanitizeFilename(name)}.mp4"`);
    Readable.fromWeb(upstream.body).pipe(res);
  } catch (err) {
    console.error(err);
    res.status(500).send("Erreur serveur pendant le téléchargement.");
  }
});

app.listen(PORT, () => {
  console.log(`TikTok downloader lancé sur http://localhost:${PORT}`);
});
