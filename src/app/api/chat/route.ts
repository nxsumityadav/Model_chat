import { NextRequest, NextResponse } from "next/server";

export const runtime = "edge";

async function attemptStream(baseUrl: string, apiKey: string, model_id: string, messages: any[]): Promise<Response> {
    const response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
            model: model_id,
            messages,
            stream: true,
        }),
    });
    return response;
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { model_id, messages } = body;

        const apiKey = process.env.CATCLAW_KEY;
        const baseUrl = process.env.CATCLAW_BASE_URL;

        if (!apiKey || !baseUrl) {
            return NextResponse.json(
                { error: "API configuration missing on server" },
                { status: 500 }
            );
        }

        const MAX_RETRIES = 3;
        let lastError = "";
        let lastStatus = 500;

        for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
            const response = await attemptStream(baseUrl, apiKey, model_id, messages);

            if (response.ok) {
                return new Response(response.body, {
                    headers: {
                        "Content-Type": "text/event-stream",
                        "Cache-Control": "no-cache",
                        "Connection": "keep-alive",
                    },
                });
            }

            lastStatus = response.status;
            const errorText = await response.text();
            lastError = errorText;
            console.error(`CatClaw API error (attempt ${attempt}/${MAX_RETRIES}):`, response.status, errorText);

            // Only retry on 503/502 (transient server errors), never on rate limits or auth errors
            const isRetryable = response.status === 503 || response.status === 502;
            if (!isRetryable || attempt === MAX_RETRIES) break;

            // Wait before retrying: 1s, 2s
            await new Promise(r => setTimeout(r, attempt * 1000));
        }

        // Try to parse a meaningful error from the last response body
        let userMessage = `Request failed (${lastStatus})`;
        try {
            const parsed = JSON.parse(lastError);
            userMessage = parsed?.error?.message || parsed?.message || parsed?.error || userMessage;
        } catch {
            if (lastError) userMessage = lastError.slice(0, 200);
        }

        return NextResponse.json({ error: userMessage }, { status: lastStatus });
    } catch (error: any) {
        console.error("API Route Error:", error);
        return NextResponse.json(
            { error: error.message || "Internal Server Error" },
            { status: 500 }
        );
    }
}
