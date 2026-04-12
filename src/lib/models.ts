export interface Model {
    id: string;
    name: string;
    status: "available" | "unavailable" | "unknown";
    model_identifier: string;
}

export const SUPPORTED_MODELS: Model[] = [
    {
        id: "gpt-4o",
        name: "GPT-4o",
        status: "available",
        model_identifier: "gpt-4o"
    },
    {
        id: "gpt-4o-mini",
        name: "GPT-4o Mini",
        status: "available",
        model_identifier: "gpt-4o-mini"
    },
    {
        id: "claude-3-5-sonnet",
        name: "Claude 3.5 Sonnet",
        status: "available",
        model_identifier: "claude-3-5-sonnet-20240620"
    },
    {
        id: "claude-3-opus",
        name: "Claude 3 Opus",
        status: "available",
        model_identifier: "claude-3-opus-20240229"
    },
    {
        id: "gemini-1-5-pro",
        name: "Gemini 1.5 Pro",
        status: "available",
        model_identifier: "gemini-1.5-pro"
    },
    {
        id: "gemini-1-5-flash",
        name: "Gemini 1.5 Flash",
        status: "available",
        model_identifier: "gemini-1.5-flash"
    },
    {
        id: "grok-2",
        name: "Grok-2",
        status: "available",
        model_identifier: "grok-2"
    },
    {
        id: "grok-beta",
        name: "Grok Beta",
        status: "available",
        model_identifier: "grok-beta"
    },
    {
        id: "deepseek-chat",
        name: "DeepSeek V3",
        status: "available",
        model_identifier: "deepseek-chat"
    },
    {
        id: "deepseek-reasoner",
        name: "DeepSeek R1",
        status: "available",
        model_identifier: "deepseek-reasoner"
    }
];
