import { createFileRoute } from "@tanstack/react-router";
import { LandingPage } from "@/components/landing/landing-page";
import "@/components/landing/landing.css";

export const Route = createFileRoute("/")({ component: LandingPage });
