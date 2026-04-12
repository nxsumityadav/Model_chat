"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { KrutimLogo } from "@/components/krutim-logo";
import { MessageSquare, Bot, Settings } from "lucide-react";
import {
    Sidebar,
    SidebarContent,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarGroup,
    SidebarGroupContent,
} from "@/components/ui/sidebar";
import { useIsMobile } from "@/hooks/use-mobile";

const navItems = [
    { href: "/chat", label: "Home", icon: MessageSquare },
    { href: "/models", label: "Model Status", icon: Bot },
    { href: "/settings", label: "Settings", icon: Settings },
];

export function AppSidebar() {
    const pathname = usePathname();
    const isMobile = useIsMobile();

    if (isMobile) return null;

    return (
        <Sidebar variant="inset" collapsible="icon">
            <SidebarHeader className="p-4">
                <div className="flex items-center gap-2.5 px-1 py-1">
                    <span className="text-foreground shrink-0">
                        <KrutimLogo size={24} />
                    </span>
                    <span className="text-base font-bold tracking-tight">
                        Krutim
                    </span>
                </div>
            </SidebarHeader>

            <SidebarContent className="px-2">
                <SidebarGroup>
                    <SidebarGroupContent>
                        <SidebarMenu>
                            {navItems.map((item) => (
                                <SidebarMenuItem key={item.href}>
                                    <SidebarMenuButton
                                        render={<Link href={item.href} />}
                                        isActive={pathname === item.href}
                                    >
                                        <item.icon />
                                        <span>{item.label}</span>
                                    </SidebarMenuButton>
                                </SidebarMenuItem>
                            ))}
                        </SidebarMenu>
                    </SidebarGroupContent>
                </SidebarGroup>
            </SidebarContent>
        </Sidebar>
    );
}
