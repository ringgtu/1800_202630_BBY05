// Back arrow: takes the user back through the pages they actually visited
// (the "trail"), so it never loops between two pages
// (e.g. library -> book info -> review -> (back) book info -> (back) library).

const TRAIL_KEY = "pageTrail";
const MAX_TRAIL = 30;

function readTrail() {
  try {
    return JSON.parse(sessionStorage.getItem(TRAIL_KEY)) ?? [];
  } catch {
    return [];
  }
}

function saveTrail(trail) {
  try {
    sessionStorage.setItem(TRAIL_KEY, JSON.stringify(trail.slice(-MAX_TRAIL)));
  } catch {
    // Storage blocked: the arrow just uses its own href
  }
}

function pathOf(url) {
  return url.pathname + url.search;
}

// Update the trail every time a page is shown
function recordVisit() {
  const here = pathOf(new URL(window.location.href));
  const trail = readTrail();
  const seenAt = trail.lastIndexOf(here);

  if (seenAt !== -1) {
    // Been here before (back arrow, browser Back, reload, saved edit): cut everything after it
    trail.length = seenAt + 1;
  } else {
    // A new page. Pages that don't load this script (like the library) still count:
    // the page we came from becomes the step before this one.
    let from = null;
    try {
      const ref = new URL(document.referrer);
      if (ref.origin === window.location.origin) from = pathOf(ref);
    } catch {
      // no referrer
    }

    if (from && from !== here) {
      const fromAt = trail.lastIndexOf(from);
      if (fromAt !== -1) {
        trail.length = fromAt + 1;
      } else {
        trail.push(from);
      }
    }
    trail.push(here);
  }

  saveTrail(trail);
}

// Hook up a back arrow: it goes to the previous page in the trail.
// If there is no previous page, the arrow's own href in the HTML is used.
export function initializeBackLink(backLink) {
  if (!backLink) return;

  const trail = readTrail();
  if (trail.length >= 2) backLink.href = trail[trail.length - 2];

  if (backLink.dataset.backReady) return; // don't add the click handler twice
  backLink.dataset.backReady = "1";

  backLink.addEventListener("click", (event) => {
    // Ctrl / Cmd / Shift / middle click: let the browser open a new tab
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;

    const current = readTrail();
    if (current.length < 2) return; // nothing before this page: use the link's own href

    event.preventDefault();
    current.pop(); // leave this page
    saveTrail(current);
    window.location.assign(current[current.length - 1]);
  });
}

// Go to a new page and remove the current page from the trail, so Back skips it.
// Use after a form is submitted (e.g. Add review -> Save -> the saved review),
// so pressing Back doesn't return to the empty form.
export function goToReplacingThisPage(url) {
  const target = new URL(url, window.location.href);
  const trail = readTrail();
  const here = pathOf(new URL(window.location.href));

  if (trail[trail.length - 1] === here) trail.pop();
  trail.push(pathOf(target));
  saveTrail(trail);

  window.location.replace(target.href);
}

function setUpPage() {
  recordVisit();
  document.querySelectorAll("#back-link, [data-back-link]").forEach(initializeBackLink);
}

setUpPage();

// When the browser restores a page from its cache (browser Back button), update the trail again
window.addEventListener("pageshow", (event) => {
  if (event.persisted) setUpPage();
});