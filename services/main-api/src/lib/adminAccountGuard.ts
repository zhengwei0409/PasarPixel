import axios from "axios";
import { ServiceError } from "../../../../shared/utils/serviceError";
import type { AdminAccount } from "../../../../shared/types/adminAccount";

// Auth owns account details and roles. Stop if it cannot verify the target.
export async function requireNonAdminAccount(authorization: string | undefined, userId: number): Promise<AdminAccount> {
    const authUrl = (process.env.AUTH_SERVICE_URL || "http://localhost:3001").replace(/\/$/, "");
    try {
        const { data } = await axios.get<AdminAccount>(`${authUrl}/auth/admin/accounts/${userId}`, {
            headers: { authorization },
            timeout: 10_000,
        });
        if (data.userId !== userId || !Array.isArray(data.roles)) {
            throw new ServiceError(503, { error: "Unable to verify the target account. Please try again." });
        }
        if (data.roles.includes("ADMIN")) {
            throw new ServiceError(403, { error: "Admin accounts cannot be modified or deleted by another admin" });
        }
        return data;
    } catch (error) {
        if (error instanceof ServiceError) throw error;
        const status = axios.isAxiosError(error) ? error.response?.status : undefined;
        if (status === 404) {
            throw new ServiceError(404, { error: "User not found" });
        } else if (status === 401 || status === 403) {
            throw new ServiceError(status, { error: "Unable to authorize the account request" });
        } else {
            throw new ServiceError(503, { error: "Unable to verify the target account. Please try again." });
        }
    }
}
