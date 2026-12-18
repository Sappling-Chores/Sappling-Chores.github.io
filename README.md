# Sappling-Chores.github.io


This is a official github.io for Sappling. 



My social handles, follow if you like my work!

* Instagram - [@ayysappling](https:/instagram.com/ayysarfaraz)
* Youtube - [ayysappling](https://www.youtube.com/@ayysappling)
* X - [@its_sappling](https://x.com/its_sappling)
* Reddit - [AyySappling](https://www.reddit.com/user/AyySappling/)
* Pinterest - [AyySappling](https://in.pinterest.com/AyySappling/)
* Discord Server - [Sapptek Flock](https://discord.gg/bWSd6WYhhD)

--------------------------------------------------------------------------

This website uses:

* HTML
* CSS
* Javascript
* Python
* pygetwindow
* Gist


Features:

* This website has clean ui
* We have 4 linked webpages including about, blog, contact and project. 
They are still to design.
* A terminal themed feature.
* My live status about what window I have opened right now. Or what song I am listening to.

--------------------------------------------------------------------------

## Browser Content Editor (`/admin.html`)

You can edit the homepage text, navigation, recent activity, projects, GitHub chart username, and social links from any browser (including your phone) without touching HTML:

1. **Open the editor**: Navigate directly to `/admin.html` on your deployed site (e.g. `https://<your-domain>/admin.html`). It is intentionally hidden from navigation/footer and marked `noindex`.
2. **Create a Fine-Grained Personal Access Token (PAT)** on GitHub:
   - Go to **GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
   - Set an **Expiration** (e.g. 30–90 days).
   - Under **Repository access**, select **Only select repositories** and pick **only** `Sappling-Chores.github.io`.
   - Under **Permissions → Repository permissions**, set **Contents** to **Read and write** (leave every other permission as *No access*).
   - Copy the token and paste it into the **GitHub Settings** panel on `/admin.html` (stored only in your browser's `localStorage`, never committed to the repo).
3. **Save changes**: Edit any field, check the **Live Preview**, and click **Save to GitHub**. GitHub Pages usually takes **1–2 minutes** to rebuild and deploy.

### Recovering if `content.json` breaks
- If you have an exported backup JSON, use **Import JSON** in `/admin.html` and save again.
- Or revert the bad commit directly with Git:
  ```bash
  git log -n 5 -- content.json
  git revert <bad-commit-sha>
  git push
  ```
- Note: `index.html` keeps fallback content and caches the last valid `content.json` in `localStorage`, so a broken fetch won't blank the site.





