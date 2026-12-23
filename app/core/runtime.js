/* DECKBOX FORM COMPONENT RUNTIME */

(() => {
    "use strict";

    if (window.DeckForm) {
        console.warn("[FORM] Runtime already exists");
        return;
    }

    const definitions = new Map();
    const instances = new Map();

    function register(definition) {
        const { id, version, create } = definition;

        if (
            typeof id !== "string" ||
            !id.length ||
            typeof create !== "function"
        ) {
            throw new TypeError("Invalid component definition");
        }

        if (definitions.has(id)) {
            throw new Error("Duplicate component: " + id);
        }

        definitions.set(id, Object.freeze({
            id,
            version: version || "1.0.0",
            create
        }));
    }

    function destroy(id) {
        const entry = instances.get(id);

        if (!entry) return false;

        instances.delete(id);

        try {
            entry.component.destroy?.();
        } finally {
            entry.controller.abort();
        }

        return true;
    }

    function mount(id, root, props = {}) {
        if (!root) {
            throw new Error("Missing component root: " + id);
        }

        const definition = definitions.get(id);

        if (!definition) {
            throw new Error("Unknown component: " + id);
        }

        const existing = instances.get(id);

        if (existing && existing.root === root) {
            existing.component.update(props);
            return existing.component;
        }

        if (existing) destroy(id);

        const controller = new AbortController();

        const context = {
            root,
            signal: controller.signal,

            listen(target, name, listener, options = {}) {
                target.addEventListener(name, listener, {
                    ...options,
                    signal: controller.signal
                });
            }
        };

        let component;

        try {
            component = definition.create(context);

            if (!component || typeof component.update !== "function") {
                throw new Error("Invalid component: " + id);
            }

            component.mount?.();
            component.update(props);

            instances.set(id, {
                root,
                component,
                controller
            });

            return component;

        } catch (error) {
            controller.abort();

            try {
                component?.destroy?.();
            } catch {}

            throw error;
        }
    }

    function update(id, props = {}) {
        const entry = instances.get(id);

        if (!entry) return false;

        entry.component.update(props);

        return true;
    }

    function list() {
        return Array.from(definitions.values(), definition => ({
            id: definition.id,
            version: definition.version,
            mounted: instances.has(definition.id)
        }));
    }

    function destroyAll() {
        for (const id of Array.from(instances.keys())) {
            try {
                destroy(id);
            } catch (error) {
                console.error("[FORM] Cleanup failed:", id, error);
            }
        }
    }

    window.DeckForm = Object.freeze({
        version: "2.0.0-alpha.1",
        register,
        mount,
        update,
        destroy,
        destroyAll,
        list,
        has: id => definitions.has(id)
    });

    window.addEventListener("pagehide", event => {
        if (!event.persisted) destroyAll();
    });

    console.info("[FORM] Component runtime initialized");
})();
