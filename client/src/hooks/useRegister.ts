import { useMutation } from "@tanstack/react-query";
import { register } from "../services/authService";
import { finishLogin } from "../lib/finishLogin";

export function useRegister() {
    return useMutation({
        mutationFn: register,
        onSuccess: finishLogin,
    });
}
