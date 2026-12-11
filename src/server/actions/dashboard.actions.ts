"use server";

import { getErrorMessage } from '@/lib/error-message';

import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { getDashboardStatsService } from "../services/dashboard.service";
import { getDashboardOverviewService, type DashboardRange } from "../services/dashboard-overview.service";
import { DASHBOARD_DEFAULT_RANGE, DASHBOARD_RANGE_IDS } from "@/constants/dashboard.constants";

async function requireAuth() {
  const session = await getServerSession(authOptions);
  if (!(session?.user as any)?.id) {
    throw new Error("No autorizado");
  }
  return session!.user as any;
}

export async function getDashboardStats() {
  try {
    await requireAuth();
    const data = await getDashboardStatsService();
    return { success: true, data };
  } catch (error: any) {
    console.error("Error fetching dashboard stats:", error);
    return { success: false, error: getErrorMessage(error, "Error al obtener estadísticas del dashboard") };
  }
}

export async function getDashboardOverview(range: DashboardRange) {
  try {
    await requireAuth();
    const safe: DashboardRange = DASHBOARD_RANGE_IDS.includes(range) ? range : DASHBOARD_DEFAULT_RANGE;
    const data = await getDashboardOverviewService(safe);
    return { success: true, data };
  } catch (error: any) {
    console.error("Error fetching dashboard overview:", error);
    return { success: false, error: getErrorMessage(error, "Error al obtener el resumen del dashboard") };
  }
}
