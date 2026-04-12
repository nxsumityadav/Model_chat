"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { ChevronDown, Activity, ShieldAlert, Zap } from "lucide-react";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

interface Model {
    id: string;
    name: string;
    base_url: string;
    api_key?: string;
    status: "available" | "unavailable" | "unknown";
    last_checked: string;
    response_time_ms: number;
    error_message?: string;
    model_identifier: string;
    created_at?: string;
}

function timeAgo(dateStr: string, mounted: boolean): string {
    if (!dateStr || !mounted) return "—";
    const now = Date.now();
    const then = new Date(dateStr).getTime();
    const diffSec = Math.floor((now - then) / 1000);
    if (diffSec < 60) return `${diffSec}s ago`;
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    return `${Math.floor(diffHr / 24)}d ago`;
}

export default function ModelsStatusPage() {
    const [models, setModels] = useState<Model[]>([]);
    const [expandedId, setExpandedId] = useState<string | null>(null);
    const [mounted, setMounted] = useState(false);

    useEffect(() => { setMounted(true); }, []);

    const available = models.filter(m => m.status === "available").length;
    const total = models.length;
    const unknown = models.filter(m => m.status !== "available" && m.status !== "unavailable").length;
    const unavailable = models.filter(m => m.status === "unavailable").length;
    const pct = total > 0 ? (available / total) * 100 : 0;

    useEffect(() => {
        fetch("/api/models")
            .then(r => r.ok ? r.json() : [])
            .then(setModels)
            .catch(() => {});
    }, []);

    return (
        <div className="min-h-screen bg-background text-foreground pb-24 md:pb-12">
            <div className="max-w-2xl mx-auto px-4 py-8 md:py-12 flex flex-col gap-8">
                {/* Header */}
                <div className="flex flex-col gap-1">
                    <h1 className="text-3xl font-bold tracking-tight">Model Status</h1>
                    <p className="text-muted-foreground">Real-time monitoring of available AI providers.</p>
                </div>

                {/* Health summary card */}
                <Card>
                    <CardHeader className="pb-3">
                        <CardDescription className="text-xs uppercase tracking-wider font-semibold">
                            System Health
                        </CardDescription>
                        <div className="flex items-end justify-between">
                            <CardTitle className="text-2xl font-bold">
                                {available}
                                <span className="text-muted-foreground font-normal text-lg"> / {total} Ready</span>
                            </CardTitle>
                            <span className="text-2xl font-bold tabular-nums">{Math.round(pct)}%</span>
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-4">
                        {/* Progress bar */}
                        <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                            <div
                                className="h-full bg-primary rounded-full transition-all duration-700"
                                style={{ width: `${pct}%` }}
                            />
                        </div>

                        <div className="flex gap-2 flex-wrap">
                            <Badge variant="outline" className="gap-1.5">
                                <Activity className="size-3 text-green-600" />
                                <span className="text-green-600">Available: {available}</span>
                            </Badge>
                            <Badge variant="outline" className="gap-1.5">
                                <ShieldAlert className="size-3 text-destructive" />
                                <span className="text-destructive">Offline: {unavailable}</span>
                            </Badge>
                            {unknown > 0 && (
                                <Badge variant="outline" className="gap-1.5">
                                    <Zap className="size-3 text-yellow-600" />
                                    <span className="text-yellow-600">Unknown: {unknown}</span>
                                </Badge>
                            )}
                        </div>
                    </CardContent>
                </Card>

                {/* Model list */}
                <div className="flex flex-col gap-2">
                    {models.map((model) => {
                        const isExpanded = expandedId === model.id;
                        return (
                            <Card key={model.id} className={cn(isExpanded && "ring-1 ring-border")}>
                                <button
                                    onClick={() => setExpandedId(isExpanded ? null : model.id)}
                                    className="flex items-center justify-between px-5 py-4 w-full text-left"
                                >
                                    <div className="flex items-center gap-3 flex-1 min-w-0">
                                        <span className={cn(
                                            "size-2.5 rounded-full shrink-0",
                                            model.status === "available" ? "bg-green-500" :
                                                model.status === "unavailable" ? "bg-destructive" : "bg-yellow-500"
                                        )} />
                                        <div className="min-w-0">
                                            <p className="text-sm font-semibold truncate">{model.name}</p>
                                            <p className="text-xs text-muted-foreground font-mono truncate">{model.model_identifier}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3 shrink-0">
                                        {model.response_time_ms > 0 && (
                                            <span className="text-xs text-muted-foreground tabular-nums">{model.response_time_ms}ms</span>
                                        )}
                                        <ChevronDown className={cn(
                                            "size-4 text-muted-foreground transition-transform duration-200",
                                            isExpanded && "rotate-180"
                                        )} />
                                    </div>
                                </button>

                                {isExpanded && (
                                    <>
                                        <Separator />
                                        <CardContent className="pt-4 pb-4 grid grid-cols-2 gap-3">
                                            <DetailBox label="Identifier" value={model.model_identifier} mono />
                                            <DetailBox label="Latency" value={`${model.response_time_ms}ms`} />
                                            <DetailBox label="Last Check" value={timeAgo(model.last_checked, mounted)} />
                                            <DetailBox label="Status" value={model.status.toUpperCase()} />
                                            {model.error_message && (
                                                <div className="col-span-2 p-3 rounded-lg bg-destructive/10 border border-destructive/20">
                                                    <p className="text-xs font-semibold text-destructive mb-1 uppercase tracking-wide">Error</p>
                                                    <p className="text-xs font-mono text-destructive/80 break-all leading-relaxed">{model.error_message}</p>
                                                </div>
                                            )}
                                        </CardContent>
                                    </>
                                )}
                            </Card>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}

function DetailBox({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
    return (
        <div className="p-3 rounded-lg bg-muted/50 border border-border">
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{label}</p>
            <p className={cn("text-xs font-medium truncate", mono && "font-mono")}>{value}</p>
        </div>
    );
}
