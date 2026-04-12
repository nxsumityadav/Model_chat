"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useChatState } from "@/components/chat-state-provider";
import { cn } from "@/lib/utils";
import { Home, Bot, Settings } from "lucide-react";

const navItems = [
    { href: "/chat", label: "Home", icon: Home },
    { href: "/models", label: "Status", icon: Bot },
    { href: "/settings", label: "Settings", icon: Settings },
];

export function MobileBottomNav() {
    const pathname = usePathname();
    const { isActiveChat } = useChatState();

    if (isActiveChat && pathname === "/chat") return null;

    return (
        <nav className="fixed bottom-0 left-0 right-0 z-50 md:hidden pb-[env(safe-area-inset-bottom)] bg-background border-t border-border">
            <div className="flex items-center justify-around h-14">
                {navItems.map((item) => {
                    const isActive = pathname === item.href;
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={cn(
                                "flex flex-col items-center justify-center gap-1 py-1 min-w-[64px] transition-colors",
                                isActive
                                    ? "text-foreground"
                                    : "text-muted-foreground hover:text-foreground"
                            )}
                        >
                            <item.icon className={cn("size-5", isActive && "stroke-[2.5px]")} />
                            <span className="text-[10px] font-medium">{item.label}</span>
                        </Link>
                    );
                })}
            </div>
        </nav>
    );
}
