import { Image01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useEffect, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

interface ProductImageProps {
  alt: string;
  className: string;
  image: File;
}

export function ProductImage({ alt, className, image }: ProductImageProps) {
  const [src, setSrc] = useState<string>();
  useEffect(() => {
    const url = URL.createObjectURL(image);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);
  return (
    <Avatar
      className={cn("overflow-hidden rounded-xl after:hidden", className)}
    >
      <AvatarImage alt={alt} className="rounded-none" src={src} />
      <AvatarFallback className="rounded-none">
        <HugeiconsIcon aria-hidden="true" icon={Image01Icon} size={20} />
      </AvatarFallback>
    </Avatar>
  );
}
