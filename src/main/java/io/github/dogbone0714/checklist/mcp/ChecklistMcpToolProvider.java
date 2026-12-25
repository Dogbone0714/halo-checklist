package io.github.dogbone0714.checklist.mcp;

import io.github.dogbone0714.checklist.Checklist;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import org.springframework.security.authentication.AuthenticationTrustResolver;
import org.springframework.security.authentication.AuthenticationTrustResolverImpl;
import org.springframework.security.core.context.ReactiveSecurityContextHolder;
import org.springframework.security.core.context.SecurityContext;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;
import run.halo.app.content.PostContentService;
import run.halo.app.core.extension.content.Post;
import run.halo.app.extension.ReactiveExtensionClient;
import run.halo.mcpserver.api.McpToolAnnotations;
import run.halo.mcpserver.api.McpToolDefinition;
import run.halo.mcpserver.api.McpToolException;
import run.halo.mcpserver.api.McpToolInvocation;
import run.halo.mcpserver.api.McpToolProvider;
import run.halo.mcpserver.api.McpToolResult;

/**
 * 提供給官方 MCP Server 插件的清單工具，對外名稱為 {@code halo-checklist__<name>}。
 *
 * <p>不可加上 {@code @Component}：必須由 {@link McpToolConfiguration} 依條件註冊，
 * 否則未安裝 MCP Server 時會因找不到 API 類別而無法啟動。
 */
public class ChecklistMcpToolProvider implements McpToolProvider {

    static final String CATEGORY = "互動式清單";
    private static final int MAX_ITEMS = 200;
    private static final int MAX_LENGTH = 500;

    private final ReactiveExtensionClient client;
    private final PostContentService postContentService;
    private final AuthenticationTrustResolver trustResolver = new AuthenticationTrustResolverImpl();

    public ChecklistMcpToolProvider(ReactiveExtensionClient client,
        PostContentService postContentService) {
        this.client = client;
        this.postContentService = postContentService;
    }

    @Override
    public Flux<McpToolDefinition> tools() {
        return Flux.just(
            tool("build_checklist", "Build interactive checklist HTML",
                "Build the HTML block of an interactive checklist that readers can tick off, print "
                    + "and export. Nothing is saved: insert the returned html unchanged into the "
                    + "post content with halo_create_post or halo_update_post. The block stays "
                    + "editable in the Halo editor. To change an existing checklist, read it with "
                    + "get_post_checklists, build a new block and replace the old one.",
                "產生互動式清單",
                "由標題與項目產生互動式清單的 HTML，供 AI 放進文章內容；不會直接修改文章。",
                schema(props(
                    "title", Map.of("type", "string", "maxLength", MAX_LENGTH,
                        "description", "Checklist title, e.g. 公司登記申辦清單"),
                    "items", Map.of("type", "array", "minItems", 1, "maxItems", MAX_ITEMS,
                        "items", schema(props(
                            "text", Map.of("type", "string", "minLength", 1,
                                "maxLength", MAX_LENGTH),
                            "note", Map.of("type", "string", "maxLength", MAX_LENGTH,
                                "description", "Optional hint, e.g. 正本＋影本各一份")
                        ), "text"))
                ), "title", "items"),
                this::buildChecklist),
            tool("get_post_checklists", "Get checklists of a post",
                "Read all interactive checklists in the latest content (including unpublished edits) "
                    + "of a post as structured title / items. Reader progress is stored only in "
                    + "readers' browsers and is not available.",
                "讀取文章中的清單",
                "讀取某篇文章最新內容中的所有互動式清單（標題、項目與補充說明）。",
                schema(props("postName", Map.of("type", "string", "minLength", 1,
                    "description",
                    "Post metadata.name, e.g. from halo_list_posts or halo_search_content.")
                ), "postName"),
                this::getPostChecklists));
    }

    private Mono<McpToolResult> buildChecklist(McpToolInvocation invocation) {
        var args = invocation.arguments();
        if (!(args.get("items") instanceof List<?> rawItems)
            || rawItems.isEmpty() || rawItems.size() > MAX_ITEMS) {
            throw invalid("items must contain 1 to " + MAX_ITEMS + " entries");
        }
        var items = rawItems.stream().map(raw -> {
            if (!(raw instanceof Map<?, ?> item)) {
                throw invalid("Every item must be an object with text and optional note");
            }
            var text = string(item, "text");
            if (text.isEmpty()) {
                throw invalid("Every item needs a non-empty text");
            }
            return new Checklist.Item(text, string(item, "note"));
        }).toList();
        var checklist = new Checklist(string(args, "title"), items);
        return Mono.just(McpToolResult.success(
            props("html", checklist.toHtml(), "itemCount", items.size())));
    }

    private Mono<McpToolResult> getPostChecklists(McpToolInvocation invocation) {
        var postName = string(invocation.arguments(), "postName");
        if (postName.isEmpty()) {
            throw invalid("postName must be a non-empty string");
        }
        return client.fetch(Post.class, postName)
            .switchIfEmpty(Mono.error(() ->
                new McpToolException("NOT_FOUND", "Post not found: " + postName)))
            .flatMap(post -> postContentService.getHeadContent(postName)
                .mapNotNull(content -> content.getContent())
                .defaultIfEmpty("")
                .map(html -> {
                    var checklists = Checklist.parse(html).stream()
                        .map(c -> props("title", c.title(), "items", c.items().stream()
                            .map(i -> props("text", i.text(), "note", i.note()))
                            .toList()))
                        .toList();
                    return McpToolResult.success(props(
                        "postName", postName,
                        "title", post.getSpec().getTitle(),
                        "total", checklists.size(),
                        "checklists", checklists));
                }));
    }

    private static String string(Map<?, ?> args, String key) {
        var value = args.get(key);
        if (value == null) {
            return "";
        }
        if (!(value instanceof String s)) {
            throw invalid(key + " must be a string");
        }
        if (s.length() > MAX_LENGTH) {
            throw invalid(key + " must be at most " + MAX_LENGTH + " characters");
        }
        return s.strip();
    }

    private McpToolDefinition tool(String name, String title, String description,
        String displayTitle, String displayDescription, Map<String, Object> inputSchema,
        Function<McpToolInvocation, Mono<McpToolResult>> handler) {
        return McpToolDefinition.builder()
            .name(name)
            .title(title)
            .description(description)
            .displayTitle(displayTitle)
            .displayDescription(displayDescription)
            .category(CATEGORY)
            .inputSchema(inputSchema)
            .annotations(McpToolAnnotations.readOnly(title))
            .permission(this::authenticated)
            // defer：讓同步拋出的參數錯誤也以 Mono error 回傳
            .handler(invocation -> Mono.defer(() -> handler.apply(invocation)))
            .build();
    }

    private Mono<Boolean> authenticated(McpToolInvocation invocation) {
        return ReactiveSecurityContextHolder.getContext()
            .map(SecurityContext::getAuthentication)
            .map(trustResolver::isAuthenticated)
            .defaultIfEmpty(false);
    }

    private static McpToolException invalid(String message) {
        return new McpToolException("INVALID_ARGUMENT", message);
    }

    private static Map<String, Object> schema(Map<String, Object> properties, String... required) {
        return props(
            "type", "object",
            "properties", properties,
            "required", List.of(required),
            "additionalProperties", false);
    }

    private static Map<String, Object> props(Object... keyValues) {
        var map = new LinkedHashMap<String, Object>();
        for (int i = 0; i < keyValues.length; i += 2) {
            map.put((String) keyValues[i], keyValues[i + 1]);
        }
        return map;
    }
}
