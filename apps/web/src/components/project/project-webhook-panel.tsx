import { Check, Copy, Eye, EyeOff, RefreshCw, Sparkles } from "@nocoo/basalt/icons";
import { Badge } from "@nocoo/basalt/components/badge";
import { Button } from "@nocoo/basalt/components/button";
import { ClipboardText } from "@nocoo/basalt/components/clipboard-text";
import { CodeBlock } from "@nocoo/basalt/components/code";
import { Label } from "@nocoo/basalt/components/label";
import { LayerCard } from "@nocoo/basalt/components/layer-card";

interface ProjectWebhookPanelProps {
  webhookUrl: string;
  webhookToken: string;
  tokenVisible: boolean;
  copied: "token" | "webhook" | "prompt" | null;
  regenerating: boolean;
  promptText: string | null;
  promptLoading: boolean;
  onCopy: (text: string, type: "token" | "webhook" | "prompt") => void | Promise<void>;
  onToggleTokenVisible: () => void;
  onRegenerateToken: () => void | Promise<void>;
  onShowPrompt: () => void | Promise<void>;
}

export function ProjectWebhookPanel({
  webhookUrl,
  webhookToken,
  tokenVisible,
  copied,
  regenerating,
  promptText,
  promptLoading,
  onCopy,
  onToggleTokenVisible,
  onRegenerateToken,
  onShowPrompt,
}: ProjectWebhookPanelProps) {
  return (
    <div className="flex flex-col gap-basalt-layout-lg">
      <LayerCard>
        <LayerCard.Header>
          <div>
            <LayerCard.Title asChild>
              <h2>Webhook Integration</h2>
            </LayerCard.Title>
            <LayerCard.Description>
              Use these credentials to send backups from your AI agent.
            </LayerCard.Description>
          </div>
        </LayerCard.Header>
        <LayerCard.Body className="flex flex-col gap-basalt-layout">
          <div className="flex flex-col gap-basalt-space-lg">
            <Label>Webhook URL</Label>
            <ClipboardText text={webhookUrl} copyLabel="Copy webhook URL" className="w-full" />
          </div>

          <div className="flex flex-col gap-basalt-space-lg">
            <Label>Authorization Token</Label>
            <div className="flex items-center gap-basalt-space-sm">
              <code className="min-w-0 flex-1 truncate rounded-basalt-md border border-basalt-border bg-basalt-control px-basalt-control-x py-basalt-control-y font-mono text-basalt-md text-basalt-foreground">
                {!webhookToken
                  ? "Token hidden - regenerate to view"
                  : tokenVisible
                    ? webhookToken
                    : "•".repeat(24)}
              </code>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={tokenVisible ? "Hide authorization token" : "Show authorization token"}
                onClick={onToggleTokenVisible}
                disabled={!webhookToken}
              >
                {tokenVisible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Copy authorization token"
                onClick={() => void onCopy(webhookToken, "token")}
                disabled={!webhookToken}
              >
                {copied === "token" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
              </Button>
            </div>
            <div className="flex items-center gap-basalt-space-lg">
              <Button
                variant="outline"
                size="sm"
                icon={<RefreshCw aria-hidden="true" />}
                loading={regenerating}
                onClick={() => void onRegenerateToken()}
              >
                Regenerate Token
              </Button>
              <Badge tone="neutral">Bearer token</Badge>
            </div>
          </div>
        </LayerCard.Body>
      </LayerCard>

      <LayerCard>
        <LayerCard.Header divided={Boolean(promptText)}>
          <div className="flex w-full items-start justify-between gap-basalt-layout">
            <div>
              <LayerCard.Title asChild>
                <h2>AI Agent Prompt</h2>
              </LayerCard.Title>
              <LayerCard.Description>
                Copy this prompt into your AI agent&apos;s instructions.
              </LayerCard.Description>
            </div>
            <Button
              variant="outline"
              size="sm"
              icon={<Sparkles aria-hidden="true" />}
              loading={promptLoading}
              onClick={() => void onShowPrompt()}
            >
              {promptText ? "Refresh" : "Generate"}
            </Button>
          </div>
        </LayerCard.Header>
        {promptText ? (
          <CodeBlock attached copyable className="max-h-96 overflow-auto">
            {promptText}
          </CodeBlock>
        ) : null}
      </LayerCard>
    </div>
  );
}
