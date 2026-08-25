import "./css/_main.css";

import "./utils";
import "./mimeTypes";
import "./store";
import "./pb";
import "./base/appHeader";
import "./base/autoAccordionOpenOnError";
import "./base/dropdownKeyboardNav";
import "./base/tooltip";
import "./base/confirm";
import "./base/dragline";
import "./base/slide";
import "./base/modal";
import "./base/toast";
import "./base/sortable";
import "./base/copyButton";
import "./base/codeBlock";
import "./base/codeEditor";
import "./base/codeBlockTabs";
import "./base/select";
import "./base/formattedDate";
import "./base/refreshButton";
import "./base/searchHistoryButton";
import "./base/credits";
import { appHeader } from "./base/appHeader";
import { initRouter } from "./router";

// tag proxy wrapper to register the global pbEvent mount:/unmount: events
// (events are intentionally not propagated to minimize performance issues)
const originalT = t;
t = new Proxy(
    {},
    {
        get(_, prop) {
            return function() {
                const config = arguments?.[0];
                if (config && config.pbEvent) {
                    const originalOnmount = config.onmount;
                    config.onmount = (el) => {
                        originalOnmount?.(el);
                        el.dataset.pb = config.pbEvent;
                        document.dispatchEvent(new CustomEvent("mount:" + config.pbEvent, { detail: el }));
                    };

                    const originalOnunmount = config.onunmount;
                    config.onunmount = (el) => {
                        document.dispatchEvent(new CustomEvent("unmount:" + config.pbEvent, { detail: el }));
                        originalOnunmount?.(el);
                    };
                }
                return originalT[prop](...arguments);
            };
        },
    },
);

document.body.prepend(t.main(
    {
        // @todo temp workaround to minimize onmount MutationObserver render flickering
        "html-class": "app",
        className: () => `app ${app.store.settings?.meta?.hideControls ? "hide-controls" : ""}`,
    },
    appHeader(),
    (el) => {
        if (typeof app.store.page == "function") {
            app.store.page(el);
        }

        return app.store.page;
    },
));

watch(
    () => app.store._ready,
    (isReady) => {
        if (isReady) {
            initRouter();
        }
    },
);

// load extensions
document.body.appendChild(t.script({
    type: "module", // allow top-level await
    src: app.pb.buildURL("/_/extensions.js"),
    onload: () => {
        app.store._ready = true;
    },
    onerror: (err) => {
        console.warn("Failed to load extensions:", err);
        app.store._ready = true;
    },
}));

// start fetching the authenticated screens chunk early for signed-in
// superusers so that the first route render doesn't have to wait for it
if (app.pb?.authStore?.isValid) {
    import("./authenticated");
}

// prewarm the lazy loaded syntax highlighter without blocking the initial render
// (it is needed as soon as a code block or code editor is displayed)
window.requestIdleCallback ? window.requestIdleCallback(() => app.utils.loadPrism()) : app.utils.loadPrism();
