package io.github.dogbone0714.checklist;

import org.springframework.stereotype.Component;
import run.halo.app.plugin.BasePlugin;
import run.halo.app.plugin.PluginContext;

/**
 * 互動式清單插件主類別。
 */
@Component
public class ChecklistPlugin extends BasePlugin {

    public ChecklistPlugin(PluginContext pluginContext) {
        super(pluginContext);
    }
}
