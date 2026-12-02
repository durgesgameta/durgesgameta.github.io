# durgesgameta.github.io

Personal academic website of Durgesh Ameta, built with Jekyll and served by GitHub Pages at <https://durgesgameta.github.io/>.

## Preview locally

```sh
./serve.sh
```

Then open <http://localhost:4000>. Pages reload when you save a file.

## Everyday edits

| To change… | Edit |
|---|---|
| News on the home page | `_data/news.yml` (newest first) |
| Papers and patents | `_data/publications.yml` |
| Bio, photo, research interests | `index.html` |
| Research themes | `research.html` |
| Jobs and education | `experience.html` |
| Awards and service | `awards.html` |
| Press clippings | `media.html` (images in `assets/img/media/`) |
| CV | replace `assets/cv/Durgesh_Ameta_CV.pdf` |

## Writing a blog post

1. Create `_posts/YYYY-MM-DD-short-title.md`.
2. Start it with:

   ```yaml
   ---
   title: "Post title"
   description: "One-sentence summary for the blog list and search engines."
   date: 2026-12-31 10:00:00 +0530
   tags: [Deep Learning]
   image: /assets/img/blog/your-cover.jpg   # optional
   math: true                               # only if the post has equations
   ---
   ```

3. Write in Markdown. Put images in `assets/img/blog/`.
   For equations, use `$$ ... $$` on its own lines for display math and `$$x_t$$` inline.
4. Commit and push. GitHub Pages rebuilds the site in about a minute.

Every post gets a clap button automatically ([Applause Button](https://applause-button.com/), no login needed for readers).
