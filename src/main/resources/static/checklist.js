/*!
 * halo-checklist 前台互動腳本
 * 將文章中的 <div data-type="halo-checklist"> 轉為可打勾、可匯出、可列印的清單。
 * 勾選進度保存在讀者瀏覽器的 localStorage，不會傳到伺服器。
 */
(function () {
  "use strict";

  var SELECTOR = 'div[data-type="halo-checklist"]';
  var STORAGE_PREFIX = "halo-checklist:v1:";

  function hash(str) {
    var h = 5381;
    for (var i = 0; i < str.length; i++) {
      h = ((h << 5) + h + str.charCodeAt(i)) | 0;
    }
    return (h >>> 0).toString(36);
  }

  function storageGet(key) {
    try {
      var raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function storageSet(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      /* 無痕模式或儲存空間被封鎖時忽略 */
    }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      }[c];
    });
  }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === "text") node.textContent = attrs[k];
        else if (k === "className") node.className = attrs[k];
        else node.setAttribute(k, attrs[k]);
      });
    }
    (children || []).forEach(function (c) {
      if (c) node.appendChild(c);
    });
    return node;
  }

  function pageTitle() {
    var t = document.querySelector("h1");
    return (t && t.textContent.trim()) || document.title || "";
  }

  function today() {
    var d = new Date();
    var p = function (n) {
      return n < 10 ? "0" + n : "" + n;
    };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }

  function readItems(root) {
    var lis = root.querySelectorAll(":scope > ul > li, :scope > ol > li");
    return Array.prototype.map.call(lis, function (li) {
      var textEl = li.querySelector(".halo-checklist__text");
      var noteEl = li.querySelector(".halo-checklist__note");
      return {
        li: li,
        text: ((textEl ? textEl.textContent : li.textContent) || "").trim(),
        note: noteEl ? (noteEl.textContent || "").trim() : "",
      };
    });
  }

  function enhance(root, index) {
    if (root.getAttribute("data-hc-ready") === "1") return;
    root.setAttribute("data-hc-ready", "1");
    root.classList.add("halo-checklist", "hc-enhanced");

    var titleEl = root.querySelector(".halo-checklist__title");
    var title =
      root.getAttribute("data-title") ||
      (titleEl && titleEl.textContent.trim()) ||
      "我的清單";
    var items = readItems(root);
    if (!items.length) return;

    var signature = hash(
      title + "\n" + items.map(function (i) { return i.text; }).join("\n")
    );
    var storageKey =
      STORAGE_PREFIX + location.pathname + ":" + index + ":" + signature;
    var saved = storageGet(storageKey) || {};
    var checkedTexts = Array.isArray(saved.checked) ? saved.checked : [];

    var uid = "hc-" + signature + "-" + index;

    items.forEach(function (item, i) {
      var li = item.li;
      li.classList.add("halo-checklist__item");
      var id = uid + "-" + i;
      var checkbox = el("input", {
        type: "checkbox",
        id: id,
        className: "hc-checkbox",
      });
      checkbox.checked = checkedTexts.indexOf(item.text) !== -1;
      item.checkbox = checkbox;

      // 將原本內容包進 label，點文字也能勾選
      var label = el("label", { for: id, className: "hc-label" });
      while (li.firstChild) label.appendChild(li.firstChild);
      li.appendChild(checkbox);
      li.appendChild(label);
      li.classList.toggle("is-checked", checkbox.checked);

      checkbox.addEventListener("change", function () {
        li.classList.toggle("is-checked", checkbox.checked);
        persist();
        render();
      });
    });

    // 進度列與工具列
    var progressText = el("span", { className: "hc-progress__text" });
    var progressBar = el("span", { className: "hc-progress__bar" });
    var progress = el("div", { className: "hc-progress" }, [
      progressText,
      el("span", { className: "hc-progress__track" }, [progressBar]),
    ]);

    function button(label, title, onClick) {
      var b = el("button", {
        type: "button",
        className: "hc-btn",
        title: title,
        text: label,
      });
      b.addEventListener("click", onClick);
      return b;
    }

    var copyBtn = button("複製", "複製清單文字", function () {
      copyText(toText(), copyBtn);
    });
    var toolbar = el("div", { className: "hc-toolbar" }, [
      progress,
      el("div", { className: "hc-actions" }, [
        button("列印", "列印我的清單", function () {
          printChecklist();
        }),
        button("匯出", "下載成文字檔", function () {
          download(toText(), title + ".txt", "text/plain");
        }),
        copyBtn,
        button("重設", "清除所有勾選", function () {
          if (!window.confirm("確定要清除這份清單的所有勾選嗎？")) return;
          items.forEach(function (it) {
            it.checkbox.checked = false;
            it.li.classList.remove("is-checked");
          });
          persist();
          render();
        }),
      ]),
    ]);
    root.appendChild(toolbar);

    function persist() {
      storageSet(storageKey, {
        checked: items
          .filter(function (it) { return it.checkbox.checked; })
          .map(function (it) { return it.text; }),
        updatedAt: Date.now(),
      });
    }

    function render() {
      var done = items.filter(function (it) { return it.checkbox.checked; }).length;
      var total = items.length;
      progressText.textContent =
        done === total ? "全部備齊 🎉 " + done + " / " + total : "已完成 " + done + " / " + total;
      progressBar.style.width = (total ? (done / total) * 100 : 0) + "%";
      root.classList.toggle("is-complete", done === total);
    }

    function toText() {
      var lines = [title, "=".repeat(Math.min(40, title.length * 2 || 4)), ""];
      items.forEach(function (it) {
        lines.push((it.checkbox.checked ? "☑ " : "☐ ") + it.text);
        if (it.note) lines.push("    " + it.note);
      });
      var done = items.filter(function (it) { return it.checkbox.checked; }).length;
      lines.push("");
      lines.push("進度：" + done + " / " + items.length);
      lines.push("來源：" + pageTitle() + " " + location.href);
      lines.push("日期：" + today());
      return lines.join("\n");
    }

    function printChecklist() {
      var rows = items
        .map(function (it) {
          return (
            '<li class="' + (it.checkbox.checked ? "done" : "") + '">' +
            '<span class="box">' + (it.checkbox.checked ? "✓" : "") + "</span>" +
            '<div><div class="text">' + escapeHtml(it.text) + "</div>" +
            (it.note ? '<div class="note">' + escapeHtml(it.note) + "</div>" : "") +
            "</div></li>"
          );
        })
        .join("");
      var html =
        "<!doctype html><html><head><meta charset='utf-8'><title>" +
        escapeHtml(title) +
        "</title><style>" +
        "body{font-family:-apple-system,'PingFang TC','Microsoft JhengHei','Noto Sans TC',sans-serif;color:#111;margin:24px;}" +
        "h1{font-size:20px;margin:0 0 4px;}" +
        ".meta{color:#555;font-size:12px;margin-bottom:16px;word-break:break-all;}" +
        "ul{list-style:none;padding:0;margin:0;}" +
        "li{display:flex;gap:10px;padding:8px 0;border-bottom:1px solid #ddd;page-break-inside:avoid;}" +
        ".box{flex:none;width:16px;height:16px;border:1.5px solid #333;border-radius:3px;text-align:center;line-height:16px;font-size:13px;margin-top:2px;}" +
        ".note{color:#555;font-size:12px;margin-top:2px;}" +
        ".done .text{color:#666;text-decoration:line-through;}" +
        "</style></head><body>" +
        "<h1>" + escapeHtml(title) + "</h1>" +
        "<div class='meta'>" + escapeHtml(pageTitle()) + "｜" + escapeHtml(location.href) + "｜列印日期 " + today() + "</div>" +
        "<ul>" + rows + "</ul></body></html>";

      var frame = el("iframe", {
        "aria-hidden": "true",
        style: "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;",
      });
      document.body.appendChild(frame);
      var doc = frame.contentWindow.document;
      doc.open();
      doc.write(html);
      doc.close();
      setTimeout(function () {
        try {
          frame.contentWindow.focus();
          frame.contentWindow.print();
        } finally {
          setTimeout(function () {
            frame.parentNode && frame.parentNode.removeChild(frame);
          }, 1000);
        }
      }, 50);
    }

    render();
  }

  function download(content, filename, type) {
    var blob = new Blob(["﻿" + content], { type: type + ";charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = el("a", { href: url, download: filename.replace(/[\\/:*?"<>|]/g, "_") });
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(url);
      a.parentNode && a.parentNode.removeChild(a);
    }, 0);
  }

  function copyText(text, btn) {
    var done = function () {
      var old = btn.textContent;
      btn.textContent = "已複製";
      setTimeout(function () { btn.textContent = old; }, 1500);
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text) && done(); });
    } else if (fallbackCopy(text)) {
      done();
    }
  }

  function fallbackCopy(text) {
    var ta = el("textarea", { style: "position:fixed;top:-1000px;opacity:0;" });
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (e) {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  }

  function init() {
    var blocks = document.querySelectorAll(SELECTOR);
    Array.prototype.forEach.call(blocks, function (root, i) {
      enhance(root, i);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
  // 支援 PJAX / Swup 等無刷新換頁主題
  ["pjax:complete", "pjax:success", "swup:contentReplaced", "swup:page:view"].forEach(function (evt) {
    document.addEventListener(evt, init);
  });
  window.HaloChecklist = { init: init };
})();
