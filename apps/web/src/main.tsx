import { StrictMode, forwardRef, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link as RouterLink } from "react-router";
import { TooltipProvider } from "@nocoo/basalt/components/tooltip";
import { Toaster } from "@nocoo/basalt/components/toast";
import { AccentProvider } from "@nocoo/basalt/providers/accent";
import { LinkProvider, type LinkComponent } from "@nocoo/basalt/providers/link";
import { ThemeProvider } from "@nocoo/basalt/providers/theme";
import { App } from "./App";
import "./index.css";

type RouterLinkAdapterProps = Omit<ComponentPropsWithoutRef<"a">, "href"> & {
  href: string;
  className?: string | undefined;
  children?: ReactNode | undefined;
};

const RouterLinkAdapter = forwardRef<HTMLAnchorElement, RouterLinkAdapterProps>(
  ({ href, className, children, rel, ...rest }, ref) => {
    const external = /^(?:https?:|mailto:|tel:|\/\/)/.test(href);
    if (external) {
      return (
        <a ref={ref} href={href} className={className} rel={rel ?? "noopener noreferrer"} {...rest}>
          {children}
        </a>
      );
    }
    return (
      <RouterLink ref={ref} to={href} className={className} rel={rel} {...rest}>
        {children}
      </RouterLink>
    );
  },
) as unknown as LinkComponent;

const rootEl = document.getElementById("root");
if (!rootEl) throw new Error("Missing #root");

createRoot(rootEl).render(
  <StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <AccentProvider
          paletteOverrides={{
            primary: { light: "146 49% 35%", dark: "146 40% 30%" },
          }}
        >
          <LinkProvider render={RouterLinkAdapter}>
            <TooltipProvider>
              <App />
              <Toaster />
            </TooltipProvider>
          </LinkProvider>
        </AccentProvider>
      </ThemeProvider>
    </BrowserRouter>
  </StrictMode>,
);
