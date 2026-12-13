# Téléchargeur TikTok sans filigrane

## Lancer en local
```bash
npm install
npm start
```
Puis ouvre http://localhost:3000

## Déployer (gratuit)
Le projet est un site Node.js classique, sans base de données. Il se déploie tel quel sur :
- Render (type "Web Service", build `npm install`, start `npm start`)
- Railway / Fly.io
- Un VPS avec `pm2 start server.js` ou un reverse-proxy (nginx) devant

Node 18 ou plus est requis (le serveur utilise `fetch` et `Readable.fromWeb` natifs).

## Comment ça marche
1. Le navigateur envoie le lien TikTok au serveur (`POST /api/info`).
2. Le serveur interroge l'API publique tikwm.com, qui renvoie l'URL de la vidéo sans
   filigrane (`play`/`hdplay`) à partir du lien TikTok.
3. Le téléchargement se fait via `/api/download`, qui retélécharge le fichier côté
   serveur (avec le bon en-tête `Referer`) et le retransmet avec un nom de fichier
   propre — c'est ce qui donne un vrai bouton "Télécharger" fiable, plutôt qu'un lien
   direct vers un autre site.

## Limites connues
- Ne fonctionne que sur des vidéos publiques (pas de compte privé, pas de contenu
  sous mot de passe).
- Dépend de la disponibilité de l'API tikwm.com ; si elle change de format de
  réponse, `server.js` (champs `play`, `hdplay`, `wmplay`) devra être ajusté.
