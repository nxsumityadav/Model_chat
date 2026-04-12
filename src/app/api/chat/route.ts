import { NextRequest, NextResponse } from "next/server";

export const runtime = "edge";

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

        const response = await fetch(`${baseUrl}/chat/completions`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
                model: model_id,
                messages: messages,
                stream: true,
            }),
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error("CatClaw API error:", errorText);
            return NextResponse.json(
                { error: `API request failed: ${response.statusText}` },
                { status: response.status }
            );
        }

        // Return the streaming response directly
        return new Response(response.body, {
            headers: {
                "Content-Type": "text/event-stream",
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
            },
        });
    } catch (error: any) {
        console.error("API Route Error:", error);
        return NextResponse.json(
            { error: error.message || "Internal Server Error" },
            { status: 500 }
        );
    }
}
