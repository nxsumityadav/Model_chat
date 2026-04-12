"use client";

import { useEffect, useState } from "react";
import { useTheme } from "@/components/theme-provider";
import { Sun, Moon, Monitor } from "lucide-react";
import { cn } from "@/lib/utils";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";

export default function SettingsPage() {
    const [mounted, setMounted] = useState(false);
    const { theme, setTheme } = useTheme();

    useEffect(() => { setMounted(true); }, []);

    const themeOptions = [
        { value: "light", label: "Light", icon: Sun },
        { value: "dark", label: "Dark", icon: Moon },
        { value: "auto", label: "Auto", icon: Monitor },
    ] as const;

    if (!mounted) return null;

    return (
        <div className="min-h-screen bg-background text-foreground pb-24 md:pb-12">
            <div className="max-w-xl mx-auto px-4 py-8 md:py-12 flex flex-col gap-8">
                {/* Header */}
                <div className="flex flex-col gap-1">
                    <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
                    <p className="text-muted-foreground">Configure your Krutim experience.</p>
                </div>

                {/* Appearance */}
                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base">Appearance</CardTitle>
                        <CardDescription>Choose your preferred color theme.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-3 gap-3">
                            {themeOptions.map((option) => (
                                <button
                                    key={option.value}
                                    onClick={() => setTheme(option.value)}
                                    className={cn(
                                        "flex flex-col items-center gap-2.5 p-4 rounded-xl border transition-colors",
                                        theme === option.value
                                            ? "bg-accent border-foreground text-foreground"
                                            : "border-border text-muted-foreground hover:bg-muted"
                                    )}
                                >
                                    <option.icon className="size-5" />
                                    <span className="text-xs font-medium">{option.label}</span>
                                </button>
                            ))}
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
