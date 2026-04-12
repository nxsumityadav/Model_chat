"use client";

import { useEffect, useState } from "react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useTheme } from "@/components/theme-provider";
import { cn } from "@/lib/utils";
import { Sun, Moon, Monitor, Info } from "lucide-react";

export default function SettingsPage() {
    const [autoCheck, setAutoCheck] = useState<boolean>(true);
    const [loading, setLoading] = useState(true);
    const [mounted, setMounted] = useState(false);
    const { theme, setTheme, resolvedTheme } = useTheme();

    useEffect(() => {
        setMounted(true);
    }, []);

    const isDark = mounted ? resolvedTheme === "dark" : false;

    useEffect(() => {
        const fetchConfig = () => {
            const savedValue = localStorage.getItem("auto_check_enabled");
            if (savedValue !== null) {
                setAutoCheck(savedValue === "true");
            }
            setLoading(false);
        };

        fetchConfig();
    }, []);

    const handleToggle = (checked: boolean) => {
        setAutoCheck(checked);
        localStorage.setItem("auto_check_enabled", String(checked));
    };

    const themeOptions = [
        { value: "light", label: "Light", icon: Sun },
        { value: "dark", label: "Dark", icon: Moon },
        { value: "auto", label: "Auto", icon: Monitor },
    ] as const;

    return (
        <div className={cn(
            "min-h-[100svh] p-4 md:p-8 pb-24 md:pb-8",
            "bg-[var(--chat-surface)] text-[var(--chat-text)] dark:bg-background dark:text-foreground"
        )}>
            <div className="max-w-2xl mx-auto space-y-6">
                {/* Header */}
                <div className="flex items-center gap-3">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
                        <p className={cn(
                            "text-[14px] mt-1",
                            "text-muted-foreground dark:text-foreground/50"
                        )}>Manage your preferences.</p>
                    </div>
                </div>

                {/* Appearance */}
                <div className={cn(
                    "rounded-2xl p-5 space-y-4",
                    "bg-white border border-black/5 dark:bg-[#242424] dark:border dark:border-[#333]"
                )}>
                    <h2 className="text-[15px] font-semibold">Appearance</h2>
                    <div className="grid grid-cols-3 gap-3">
                        {themeOptions.map((option) => (
                            <button
                                key={option.value}
                                onClick={() => setTheme(option.value)}
                                className={cn(
                                    "flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all",
                                    theme === option.value
                                        ? "border-blue-500 bg-blue-500/5 dark:bg-blue-500/15"
                                        : "border-black/5 bg-transparent hover:border-black/15 dark:border-[#333] dark:bg-transparent dark:hover:border-[#444]"
                                )}
                            >
                                <option.icon className={cn(
                                    "w-[22px] h-[22px]",
                                    theme === option.value
                                        ? "text-blue-500"
                                        : "text-muted-foreground dark:text-foreground/50"
                                )} />
                                <span className={cn(
                                    "text-[13px] font-medium",
                                    theme === option.value
                                        ? "text-blue-500"
                                        : "text-muted-foreground dark:text-foreground/60"
                                )}>{option.label}</span>
                            </button>
                        ))}
                    </div>
                </div>

                {/* Monitoring */}
                <div className={cn(
                    "rounded-2xl p-5 space-y-4",
                    "bg-white border border-black/5 dark:bg-[#242424] dark:border dark:border-[#333]"
                )}>
                    <h2 className="text-[15px] font-semibold">System Monitoring</h2>

                    <div className={cn(
                        "flex items-center justify-between p-4 rounded-xl",
                        "bg-gray-50 border border-black/5 dark:bg-[#1a1a1a] dark:border dark:border-[#333]"
                    )}>
                        <div className="space-y-0.5 pr-4">
                            <Label htmlFor="auto-check" className="text-[14px] font-medium">
                                Auto Health Checks
                            </Label>
                            <p className={cn(
                                "text-[12px]",
                                "text-muted-foreground dark:text-foreground/40"
                            )}>
                                Monitor model availability automatically.
                            </p>
                        </div>
                        <Switch
                            id="auto-check"
                            checked={autoCheck}
                            onCheckedChange={handleToggle}
                            disabled={loading}
                        />
                    </div>

                    <div className={cn(
                        "flex items-start gap-2.5 p-3.5 rounded-xl text-[12px]",
                        "bg-black/[0.03] text-[var(--chat-text)]/70 dark:bg-white/5 dark:text-foreground/60"
                    )}>
                        <Info className="w-4 h-4 mt-0.5 shrink-0" />
                        <p className="leading-relaxed">
                            Frequent checks may impact rate limits of certain providers.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
