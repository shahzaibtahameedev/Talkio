import { Routes } from "@angular/router";

import { Dashboard } from "./features/dashboard/dashboard";
import { ChatShell } from "./features/chat/chat-shell/chat-shell";

export const routes: Routes = [
    {
        path: "",
        component: Dashboard,
        title: "WhatsApp Assistant – Clinic Dashboard",
    },
    {
        path: "demo",
        component: ChatShell,
        title: "Talkio – Live Demo",
    },
    {
        path: "chat",
        redirectTo: "demo",
        pathMatch: "full",
    },
    {
        path: "**",
        redirectTo: "",
    },
];
