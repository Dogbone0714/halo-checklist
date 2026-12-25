package io.github.dogbone0714.checklist;

import java.util.List;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Element;

/**
 * 文章中的一份互動式清單。HTML 結構必須與編輯器節點
 * （ui/src/extension/index.ts 的 renderHTML／parseHTML）一致，兩邊才能互相讀取。
 */
public record Checklist(String title, List<Item> items) {

    private static final String SELECTOR = "div[data-type=halo-checklist]";

    public record Item(String text, String note) {
    }

    public String toHtml() {
        var root = new Element("div")
            .attr("data-type", "halo-checklist")
            .attr("data-title", title)
            .addClass("halo-checklist");
        root.appendElement("p").addClass("halo-checklist__title").text(title);
        var list = root.appendElement("ul").addClass("halo-checklist__list");
        for (var item : items) {
            var li = list.appendElement("li").addClass("halo-checklist__item");
            li.appendElement("span").addClass("halo-checklist__text").text(item.text());
            if (!item.note().isEmpty()) {
                li.appendElement("span").addClass("halo-checklist__note").text(item.note());
            }
        }
        // 不使用 jsoup 的縮排輸出，避免在文字中插入多餘空白
        var document = Jsoup.parseBodyFragment("");
        document.outputSettings().prettyPrint(false);
        document.body().appendChild(root);
        return document.body().html();
    }

    public static List<Checklist> parse(String html) {
        if (html == null || html.isBlank()) {
            return List.of();
        }
        return Jsoup.parseBodyFragment(html).select(SELECTOR).stream()
            .map(Checklist::fromElement)
            .toList();
    }

    private static Checklist fromElement(Element root) {
        var title = root.hasAttr("data-title")
            ? root.attr("data-title")
            : textOf(root.selectFirst(".halo-checklist__title"));
        var items = root.children().stream()
            .filter(list -> list.normalName().equals("ul") || list.normalName().equals("ol"))
            .flatMap(list -> list.children().stream())
            .filter(li -> li.normalName().equals("li"))
            .map(li -> {
                var text = li.selectFirst(".halo-checklist__text");
                return new Item(textOf(text == null ? li : text),
                    textOf(li.selectFirst(".halo-checklist__note")));
            })
            .toList();
        return new Checklist(title, items);
    }

    private static String textOf(Element element) {
        return element == null ? "" : element.text().strip();
    }
}
