import { NextResponse } from "next/server";

export const runtime = "edge";

// Cache structure in memory (ephemeral per instance but helpful)
let cachedModels: any[] | null = null;
let lastFetchTime = 0;
const CACHE_TTL = 15 * 60 * 1000; // 15 minutes in ms

export async function GET() {
    try {
        const now = Date.now();
        
        // Return cached models if they exist and are not expired
        if (cachedModels && (now - lastFetchTime < CACHE_TTL)) {
            return NextResponse.json(cachedModels);
        }

        const apiKey = process.env.CATCLAW_KEY;
        const baseUrl = process.env.CATCLAW_BASE_URL;

        if (!apiKey || !baseUrl) {
            return NextResponse.json({ error: "API configuration missing" }, { status: 500 });
        }

        // Fetch from CatClaw with Next.js revalidation as a second layer of defense
        const response = await fetch(`${baseUrl}/models`, {
            headers: {
                "Authorization": `Bearer ${apiKey}`,
            },
            next: { revalidate: 900 } // 15 minutes revalidation at the fetch level
        });

        if (!response.ok) {
            throw new Error(`Failed to fetch models: ${response.statusText}`);
        }

        const data = await response.json();
        
        // Filter for "free group" models ([免费])
        // Also map to the app's internal Model interface
        const filteredModels = (data.data || [])
            .filter((m: any) => m.id.includes("[免费]"))
            .map((m: any) => {
                // Remove [免费] specifically first, then any other Chinese characters
                let cleanName = m.id.replace("[免费]", "").replace(/[^\x00-\x7F]+/g, "").trim();
                // Remove resulting empty brackets if they exist
                cleanName = cleanName.replace(/^\[\]/, "").trim();
                
                return {
                    id: m.id,
                    name: cleanName || m.id, // Fallback to original ID if name becomes empty
                    status: "available",
                    model_identifier: cleanName || m.id
                };
            })
            .sort((a: any, b: any) => a.name.localeCompare(b.name));

        // Update local cache
        cachedModels = filteredModels;
        lastFetchTime = now;

        return NextResponse.json(filteredModels);
    } catch (error: any) {
        console.error("Models API Error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
