const form = document.getElementById("download-form");
const urlInput = document.getElementById("url-input");
const statusEl = document.getElementById("status");
const result = document.getElementById("result");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const url = urlInput.value.trim();
  if (!url) return;

  statusEl.textContent = "Récupération de la vidéo...";
  result.hidden = true;

  try {
    const response = await fetch("/api/info", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });
    const data = await response.json();

    if (!response.ok) {
      statusEl.textContent = data.error || "Erreur inconnue.";
      return;
    }

    document.getElementById("video-cover").src = data.cover || "";
    document.getElementById("video-title").textContent = data.title || "(sans titre)";
    const authorLine = data.author ? `par @${data.author}` : "";
    const resolutionLine = data.resolution ? `  •  ${data.resolution}` : "";
    document.getElementById("video-author").textContent = authorLine + resolutionLine;

    const hdButton = document.getElementById("download-hd");
    hdButton.textContent = data.watermarked
      ? "Télécharger (avec filigrane — aucune version propre dispo)"
      : "Télécharger (HD, sans filigrane)";
    const standardButton = document.getElementById("download-standard");
    hdButton.href = data.downloadUrl;
    if (data.standardUrl) {
      standardButton.href = data.standardUrl;
      standardButton.style.display = "inline-block";
    } else {
      standardButton.style.display = "none";
    }

    result.hidden = false;
    statusEl.textContent = "";
  } catch (err) {
    statusEl.textContent = "Erreur de connexion au serveur.";
  }
});
