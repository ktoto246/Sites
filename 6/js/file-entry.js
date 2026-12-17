if (location.protocol === "file:") {
  const origin = "http://127.0.0.1:4173";
  const page = location.pathname.split("/").pop();
  const target = origin + "/" + page + location.search + location.hash;
  const probe = new Image();
  probe.onload = () => location.replace(target);
  function showHelp() {
    function display() {
      document.querySelector("#main").innerHTML =
        '<div class="container page"><h1>Запустите локальный сайт</h1>' +
        '<p>Выполните <code>node serve.js</code> в папке проекта, затем откройте страницу.</p>' +
        '<a class="button primary" id="local-site">Открыть сайт</a></div>';
      document.querySelector("#local-site").href = target;
    }
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", display, { once: true });
    } else {
      display();
    }
  }
  probe.onerror = showHelp;
  probe.src = origin + "/assets/images/wheat.jpg";
}
