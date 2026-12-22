// Sets the light or dark theme before the page paints, so a dark-theme user never sees a white flash.
// A file, not an inline script, so the content security policy can forbid inline scripts.
document.documentElement.dataset.theme = localStorage.getItem("sv-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
