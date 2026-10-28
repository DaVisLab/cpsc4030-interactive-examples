# Order matters: classroom experiment

A static HTML, CSS, JavaScript and D3 activity suitable for GitHub Pages. D3 and fonts load from a CDN, so students need internet access.

## Set up shared class results

1. Create a Supabase project. In its SQL Editor, run the entire `supabase-setup.sql` file. This creates the response table and two public database functions. The table has row-level security and is not directly accessible to students; the public results function returns only the number of responses and aggregate accuracy, mean times, and population standard deviations.
   If the database was set up before standard deviation was added, run `supabase-stddev-update.sql` in the SQL Editor to update the existing results function without deleting responses.
2. In the Supabase project’s Connect dialog, find the Project URL and **publishable key** (the legacy anon key also works). Put them in `config.js`. Never put a secret key or service role key in this file or in GitHub.
3. Publish this folder's files to GitHub Pages. Visit the site, complete a trial, and open the results page in another browser or device to confirm the count updates. The results page polls every five seconds.

Each completed response is sent automatically. If a submission fails, it remains in local storage when available and is retried when the site is reopened or the student selects Retry saving. The response can also be downloaded as a backup, but downloaded files are not automatically imported into the database. If local storage is unavailable, keep the completion page open to retry or download the backup. Each attempt counts as a separate participant. Clearing browser data before a failed submission is retried removes the local copy.

The public key and endpoints are accessible to anyone who visits the site. The SQL restricts stored fields and denies direct access to raw responses, but anonymous submissions can be fabricated or repeated. For a classroom demonstration this may be acceptable; use authenticated access, rate limiting and a separate class/session identifier if stronger integrity or class separation is required. All users of this database share one results pool. You can clear the table through the Supabase dashboard before a new class.

## Run locally

Open `index.html` in a modern browser or serve this folder with `python3 -m http.server 8000` and visit `http://localhost:8000`. Until `config.js` is configured, the study works locally but class sync is unavailable.

The tasks use the same 30 synthetic values with a different target in each task: Ashford, Alder, and Lakewood. In the third task, selecting a bar highlights it across sorting. Each task has an untimed instruction screen; the timer begins when the student selects Next. Times include time spent away from the page. The activity is intended for discussion, not a controlled research study.

After the results, the next interaction compares immediate and animated sorting side by side. Click a bar in either chart to highlight it in both, or click it again to remove the selection. Reset returns the charts to alphabetical order while preserving the selection for replay. This comparison does not record a response.

The following linked-selection interaction shows 30 synthetic observations in a scatterplot and eight category counts. Select a point, click a category bar, draw a lasso, or brush an x-axis range; the selection is reflected in both views. Each new selection replaces the previous one. This interaction does not record responses.

The final gallery shows the same selected points using color, transparency, border, size, and jitter. Jitter pauses when the browser requests reduced motion.

The final discovery game uses a 50-point scatterplot. It reveals a checklist item for each mouse selection trigger found. Proximity uses an orange outline while clicked selections use orange fill; Ctrl-click toggles membership in a multi-selection.

The last interaction compares geometric and semantic zoom and pan. Geometric zoom keeps individual marks a constant screen size; semantic zoom groups nearby points into clusters, recomputing membership on zoom but preserving it on pan. Numbered marks indicate cluster counts. The two views have independent zoom controls and use the same synthetic data.
