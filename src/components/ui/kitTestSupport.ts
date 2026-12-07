import { createElement, type ComponentProps, type ComponentType, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

/** The `t` of the tests: the key, with the options after it when there are any. */
export const fakeT = (key: string, options?: Record<string, unknown>) => (options ? `${key} ${JSON.stringify(options)}` : key);

/**
 * Renders a component to static markup with typed props and optional children.
 *
 * @param {ComponentType<P>} component - The component.
 * @param {P} props - Its props.
 * @param {...ReactElement | string} children - Children to render inside.
 * @returns {string} The HTML.
 */
export function render<P extends object>(component: ComponentType<P>, props: Omit<P, "children">, ...children: (ReactElement | string)[]): string {
  return renderToStaticMarkup(createElement(component as ComponentType<ComponentProps<ComponentType<P>>>, props as P, ...children));
}
