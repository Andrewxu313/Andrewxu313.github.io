# Tairan Xu — Personal Homepage

Zero-dependency static personal homepage (`index.html`, `style.css`, `script.js`) built with Apple Design & Design Engineering principles (native system typography with optical sizing, translucent floating navigation with critically-damped spring indicator, light/dark appearance adaptation, accessible reduced-motion/transparency support, and swipe-to-dismiss toast feedback).

## Local preview

```sh
cd /Volumes/DevSSD/workspace/tools/personal-homepage
python3 -m http.server 8000
```

Open <http://localhost:8000>.

## Updating your portrait photo

The portrait image lives at `assets/portrait.jpg` (`800×800` square). Replace that file with another square photo (recommended `>= 640×640`) to update the homepage photo without editing HTML.

## GitHub Profile README

A matching profile intro for `https://github.com/Andrewxu313` is ready at `github-profile/README.md`.
To publish it on your GitHub profile page, create a public repository named `Andrewxu313/Andrewxu313` and push `github-profile/README.md` as its root `README.md`.
