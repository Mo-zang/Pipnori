document.documentElement.lang =
  new URLSearchParams(location.search).get("lang") === "en" ? "en" : "ko";
