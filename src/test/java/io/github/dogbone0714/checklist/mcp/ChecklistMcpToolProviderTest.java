package io.github.dogbone0714.checklist.mcp;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import io.github.dogbone0714.checklist.Checklist;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.context.ReactiveSecurityContextHolder;
import reactor.core.publisher.Mono;
import run.halo.app.content.ContentWrapper;
import run.halo.app.content.PostContentService;
import run.halo.app.core.extension.content.Post;
import run.halo.app.extension.ReactiveExtensionClient;
import run.halo.mcpserver.api.McpToolException;
import run.halo.mcpserver.api.McpToolInvocation;

class ChecklistMcpToolProviderTest {

    private final ReactiveExtensionClient client = mock(ReactiveExtensionClient.class);
    private final PostContentService contents = mock(PostContentService.class);
    private final ChecklistMcpToolProvider provider = new ChecklistMcpToolProvider(client, contents);

    private Map<String, Object> call(String name, Map<String, Object> args) {
        var tool = provider.tools().filter(t -> t.name().equals(name)).blockFirst();
        var result = tool.handler().execute(new McpToolInvocation(name, args)).block();
        assertThat(result.error()).isFalse();
        return result.structuredContent();
    }

    @Test
    void buildsSameMarkupAsEditorAndEscapesInput() {
        assertThat(call("build_checklist", Map.of("title", "申辦 \"A\"", "items", List.of(
            Map.of("text", "身分證 <b>", "note", "正本"), Map.of("text", "印章")))))
            .containsEntry("itemCount", 2)
            .containsEntry("html",
                "<div data-type=\"halo-checklist\" data-title=\"申辦 &quot;A&quot;\" class=\"halo-checklist\">"
                    + "<p class=\"halo-checklist__title\">申辦 \"A\"</p>"
                    + "<ul class=\"halo-checklist__list\">"
                    + "<li class=\"halo-checklist__item\">"
                    + "<span class=\"halo-checklist__text\">身分證 &lt;b&gt;</span>"
                    + "<span class=\"halo-checklist__note\">正本</span></li>"
                    + "<li class=\"halo-checklist__item\">"
                    + "<span class=\"halo-checklist__text\">印章</span></li></ul></div>");
    }

    @Test
    void readsBackChecklistsFromPost() {
        var checklist = new Checklist("清單", List.of(
            new Checklist.Item("甲 & 乙", ""), new Checklist.Item("丙", "說明")));
        var post = new Post();
        post.setSpec(new Post.PostSpec());
        post.getSpec().setTitle("文章");
        when(client.fetch(Post.class, "p")).thenReturn(Mono.just(post));
        when(contents.getHeadContent("p")).thenReturn(Mono.just(ContentWrapper.builder()
            .content("<p>前</p>" + checklist.toHtml() + "<ul><li>一般清單</li></ul>").build()));

        assertThat(Checklist.parse(checklist.toHtml())).containsExactly(checklist);
        assertThat(call("get_post_checklists", Map.of("postName", "p")))
            .containsEntry("total", 1)
            .containsEntry("checklists", List.of(Map.of("title", "清單", "items", List.of(
                Map.of("text", "甲 & 乙", "note", ""), Map.of("text", "丙", "note", "說明")))));

        when(contents.getHeadContent("p")).thenReturn(Mono.empty());
        assertThat(call("get_post_checklists", Map.of("postName", "p"))).containsEntry("total", 0);
    }

    @Test
    void rejectsInvalidArguments() {
        when(client.fetch(any(Class.class), anyString())).thenReturn(Mono.empty());
        for (Map<String, Object> args : List.<Map<String, Object>>of(
            Map.of("title", "x"),
            Map.of("title", "x", "items", List.of()),
            Map.of("title", "x", "items", List.of("字串")),
            Map.of("title", "x", "items", List.of(Map.of("text", " "))),
            Map.of("title", 1, "items", List.of(Map.of("text", "a"))))) {
            assertThatThrownBy(() -> call("build_checklist", args))
                .isInstanceOf(McpToolException.class);
        }
        assertThatThrownBy(() -> call("get_post_checklists", Map.of("postName", "nope")))
            .isInstanceOf(McpToolException.class).hasMessageContaining("nope");
    }

    @Test
    void everyToolRequiresAuthentication() {
        var user = new TestingAuthenticationToken("mcp", "n/a", "ROLE_x");
        provider.tools().toIterable().forEach(t -> {
            var check = t.permission().check(new McpToolInvocation(t.name(), Map.of()));
            assertThat(check.block()).isFalse();
            assertThat(check.contextWrite(ReactiveSecurityContextHolder.withAuthentication(user))
                .block()).isTrue();
        });
    }
}
