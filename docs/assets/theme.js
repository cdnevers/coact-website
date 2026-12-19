// Font and default look.
function coactTheme(s) {
  s = s || {};
  var root = document.documentElement, font = s.font || "Barlow";
  var link = document.getElementById("coact-font") || document.head.appendChild(Object.assign(document.createElement("link"), { id: "coact-font", rel: "stylesheet" }));
  link.href = "https://fonts.googleapis.com/css2?family=" + font.replace(/ /g, "+") + ":ital,wght@0,300;0,400;0,600;0,700;1,400&display=swap";
  root.removeAttribute("style");
  root.style.setProperty("--font", '"' + font + '"');
  for (var k in s.vars || {}) root.style.setProperty(k, s.vars[k]);
  root.dataset.ramp = s.ramp || "top";
  root.dataset.mark = s.mark || "plain";
  root.dataset.hero = s.hero || "tint";
}
coactTheme(JSON.parse(localStorage.getItem("coact-style") || "null"));
