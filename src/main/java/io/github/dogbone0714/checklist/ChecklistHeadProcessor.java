package io.github.dogbone0714.checklist;

import org.springframework.stereotype.Component;
import org.thymeleaf.context.ITemplateContext;
import org.thymeleaf.model.IModel;
import org.thymeleaf.model.IModelFactory;
import org.thymeleaf.processor.element.IElementModelStructureHandler;
import reactor.core.publisher.Mono;
import run.halo.app.plugin.PluginContext;
import run.halo.app.theme.dialect.TemplateHeadProcessor;

/**
 * 在前台主題頁面的 head 注入互動式清單所需的 CSS 與 JS。
 * 腳本只會處理文章中帶有 data-type="halo-checklist" 的區塊，沒有清單的頁面不受影響。
 */
@Component
public class ChecklistHeadProcessor implements TemplateHeadProcessor {

    private final PluginContext pluginContext;

    public ChecklistHeadProcessor(PluginContext pluginContext) {
        this.pluginContext = pluginContext;
    }

    @Override
    public Mono<Void> process(ITemplateContext context, IModel model,
        IElementModelStructureHandler structureHandler) {
        String base = "/plugins/" + pluginContext.getName() + "/assets/static/";
        String ver = pluginContext.getVersion();
        IModelFactory factory = context.getModelFactory();
        model.add(factory.createText("""
            <!-- halo-checklist start -->
            <link rel="stylesheet" href="%1$schecklist.css?v=%2$s" />
            <script defer src="%1$schecklist.js?v=%2$s"></script>
            <!-- halo-checklist end -->
            """.formatted(base, ver)));
        return Mono.empty();
    }
}
