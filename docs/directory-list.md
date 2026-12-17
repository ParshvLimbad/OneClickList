# The directory list

`server/directories.seed.json` holds **852 directories**. Each one was opened in headless Chrome and kept only if its page has a real listing form, or a login page in front of one.

| | Count |
|---|---|
| No login needed | 460 |
| Account login required | 278 |
| "Sign in with Google" only | 114 |
| Of all of these, with a CAPTCHA | 210 |

By category: AI tools 254, SaaS catalogs 166, general 160, launch boards 157, startup directories 47, design galleries 25, developer tools 19, review sites 16, alternatives 8.

Directories change all the time. A site that worked when the list was built can close, start charging, or redesign its form. The app marks such submissions as failed and you can disable the directory with one click.

## Where it came from

The 1,671 candidate URLs in [`lists/candidates.tsv`](../lists/candidates.tsv) were collected from these public GitHub lists. Thank you to their maintainers.

- [Praneetbrar/startup-launch-platforms](https://github.com/Praneetbrar/startup-launch-platforms)
- [ammohitchaprana/Awesome-SaaS-Directories](https://github.com/ammohitchaprana/Awesome-SaaS-Directories)
- [avinash201199/Awesome-Startup-Launch](https://github.com/avinash201199/Awesome-Startup-Launch)
- [awesome-directories/awesome-directories](https://github.com/awesome-directories/awesome-directories)
- [best-directories/product-hunt-alternatives](https://github.com/best-directories/product-hunt-alternatives)
- [directorieswiki/awesome-directories](https://github.com/directorieswiki/awesome-directories)
- [harisahmad59/best-saas-directories](https://github.com/harisahmad59/best-saas-directories)
- [mahseema/awesome-saas-directories](https://github.com/mahseema/awesome-saas-directories)
- [mezmer90/saas-directories](https://github.com/mezmer90/saas-directories)
- [mmmmingos/where-to-submit-your-startup](https://github.com/mmmmingos/where-to-submit-your-startup)
- [mukund1158/awesome-startup-launch-directories](https://github.com/mukund1158/awesome-startup-launch-directories)
- [nilandev/startup-directories](https://github.com/nilandev/startup-directories)
- [paulboguta/awesome-backlink-directories](https://github.com/paulboguta/awesome-backlink-directories)
- [paulboguta/awesome-dofollow-backlink-directories](https://github.com/paulboguta/awesome-dofollow-backlink-directories)
- [rushout09/directory-submission-sites](https://github.com/rushout09/directory-submission-sites)
- [theshubh77/awesome-saas-directories](https://github.com/theshubh77/awesome-saas-directories)
- [tomrzv/AI-Directories](https://github.com/tomrzv/AI-Directories)
- [vinggle/ai-tools-directories-list](https://github.com/vinggle/ai-tools-directories-list)
- [xioanchin/awesome-launch-platforms](https://github.com/xioanchin/awesome-launch-platforms)
- [yokomakes/awesome-saas-directories](https://github.com/yokomakes/awesome-saas-directories)

`candidates.tsv` columns: number of lists that mention the site, host, name, submit URL.

## Adding your own directories

On the **Directories** page:

- **Add** one with a name and its submit-page URL.
- **Import** many at once by pasting lines like `Name, https://site.com/submit, Category` (tab-separated also works; name and category are optional).
- **Check** selected directories to re-test whether their pages still load, and whether they show a login wall or CAPTCHA.

## Rebuilding the list from scratch

The two scripts used to build the list are included. They need Chrome installed.

```bash
# 1. Open every candidate in headless Chrome and classify it (resumable; takes about an hour)
node server/deep-check.js lists/candidates.tsv lists/results.jsonl 8

# Optional: re-check only the sites that timed out, with a longer timeout
GOTO_TIMEOUT=60000 node server/deep-check.js lists/retry.tsv lists/results.jsonl 4

# 2. Keep the working ones and write server/directories.seed.json
node server/build-seed.js lists/results.jsonl
```

`deep-check.js` records, for each site, whether it has a form (`form`), a login (`login`), no form (`none`) or is unreachable (`dead`), plus the final URL, number of fields, CAPTCHA and login type. `build-seed.js` drops dead, parked and non-directory domains, removes duplicates, guesses a category and cleans up names.

To push a rebuilt list into an existing install, bump `SEED_VERSION` in `server/seed.js`. On the next start, new directories are added and entries from the old built-in list that are no longer in it are disabled (never deleted).

## Reporting a broken directory

Open an issue with the directory name and what happened, or send a pull request that edits `server/directories.seed.json`.
