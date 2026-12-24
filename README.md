<div align="center">

# Dev Dashboard

</div>

A lean, static dashboard for selected GitHub repos — open issues & PRs, last update,
Packagist downloads, download trend and a per-package monthly graph.

> [!IMPORTANT]
> This package is intended for use in my personal projects only. It is not designed for general use.

## ⚙️ Configuration

The curated repo list lives in the **GitHub secret `REPOS_CONFIG`** (JSON) — so the
project stays forkable without committing your own list.

> [!TIP]
> See [`repos.example.json`](./repos.example.json) for the full format reference.

Example entry:

```json
[
  { "repo": "owner/name", "group": "TYPO3", "logo": "https://…/logo.svg" },
  { "repo": "owner/app", "packagist": false }
]
```

## 🚀 Development

```bash
npm install
cp repos.example.json repos.json            # local config (gitignored)
GITHUB_TOKEN=$(gh auth token) npm run fetch  # creates public/data.json + public/logos/
npm run dev                                  # http://localhost:5174 (add `-- --host` for LAN access)
```

`GITHUB_TOKEN` is required: all GitHub data comes from a single GraphQL query, which has
no anonymous access. A token without any scopes is enough for public repos.

## 🔒 Security

- The config is validated before use — every value ends up in a request URL or file name.
- Logos are self-hosted, size-capped, type-checked; SVGs that could execute script are rejected.
- The production build ships a strict Content-Security-Policy (generated in `vite.config.js`).
- A run that resolves fewer than half of the configured repos fails instead of deploying.

> [!NOTE]
> `REPOS_CONFIG` keeps the list out of the repository, not out of the public eye: every
> configured repo is part of the deployed `data.json`.

## 🔥 Quality

```bash
npm run lint && npm run format:check && npm run check && npm test && npm run build
```

## 📜 License

This project is licensed under [GNU General Public License 3.0 (or later)](LICENSE).
