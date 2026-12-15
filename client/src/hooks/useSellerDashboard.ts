import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useAuth } from "./useAuth";
import type { SellerOrderFilters } from "../types/seller";
import {
    getSellerDashboard,
    getSellerRecentOrders,
} from "../services/sellerService";

export function useSellerDashboard() {
    return useQuery({
        queryKey: ["seller", "dashboard"],
        queryFn: () => getSellerDashboard(),
    });
}

export function useSellerRecentOrders(filters: SellerOrderFilters, enabled: boolean) {
    const { user } = useAuth();
    return useQuery({
        queryKey: ["seller", user?.sub, "recent-orders", filters],
        queryFn: ({ signal }) => getSellerRecentOrders(filters, signal),
        enabled: enabled && !!user,
        placeholderData: keepPreviousData,
    });
}
