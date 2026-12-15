import { AudioLines, Box, Film, ImageIcon, Layers, Type } from "lucide-react";
import type { AssetCategory } from "@/types/asset";

export const CATEGORIES = [
    { value: "THREE_D_MODEL", label: "3D models", icon: Box },
    { value: "IMAGE", label: "Images", icon: ImageIcon },
    { value: "VIDEO", label: "Videos", icon: Film },
    { value: "SOUND_EFFECT", label: "Audio", icon: AudioLines },
    { value: "FONT", label: "Fonts", icon: Type },
    { value: "ANIMATION", label: "Animations", icon: Layers },
] satisfies { value: AssetCategory; label: string; icon: typeof Box }[];
