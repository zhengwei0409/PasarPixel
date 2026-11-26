import { Link } from 'react-router-dom';
import { DropdownMenu } from 'radix-ui';
import { ChevronDown, LogOut, Package, Settings, ShoppingBag, Store, UserRound } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { useProfile } from '@/hooks/useProfile';

interface AccountMenuProps {
    theme?: 'home';
    email: string;
    isBuyer: boolean;
    isSeller: boolean;
    logout: () => Promise<void>;
}

export default function AccountMenu({ theme, email, isBuyer, isSeller, logout }: AccountMenuProps) {
    const { data: profile } = useProfile();
    const name = profile?.name?.trim() || email;
    const itemClass = 'nav-control-text flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-[var(--nav-label)] outline-none transition-colors data-[highlighted]:bg-[var(--nav-hover)] data-[highlighted]:text-[var(--nav-action)] motion-reduce:transition-none';

    return (
        <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
                <Button variant="ghost" className="h-10 gap-2 rounded-full px-1 text-[var(--nav-label)] hover:bg-[var(--nav-hover)] data-[state=open]:bg-[var(--nav-hover)] focus-visible:ring-[var(--nav-focus)] motion-reduce:transition-none sm:pr-2" aria-label="Open account menu">
                    <Avatar className="size-8">
                        {profile?.avatarUrl && <AvatarImage src={profile.avatarUrl} alt="" />}
                        <AvatarFallback className="bg-[var(--nav-tint)] text-xs font-medium text-[var(--nav-accent)]">{name.charAt(0).toUpperCase()}</AvatarFallback>
                    </Avatar>
                    <span className="nav-control-text hidden max-w-28 truncate font-medium xl:block">{name}</span>
                    <ChevronDown className="hidden size-3.5 sm:block" aria-hidden="true" />
                </Button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
                <DropdownMenu.Content data-navbar-theme={theme} align="end" sideOffset={12} collisionPadding={16} className="site-navbar-theme z-50 w-64 max-w-[calc(100vw-2rem)] rounded-xl border border-[var(--nav-line)] bg-[var(--nav-surface)] p-1.5 shadow-[0_12px_40px_-12px_rgba(37,40,35,0.2)] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-top-1 data-[state=open]:duration-150 motion-reduce:animate-none">
                    <DropdownMenu.Label className="px-3 py-3">
                        <p className="nav-control-text truncate font-medium text-[var(--nav-ink)]">{name}</p>
                        <p className="mt-1 truncate text-xs font-normal text-[var(--nav-muted)]">{email}</p>
                    </DropdownMenu.Label>
                    <DropdownMenu.Separator className="mx-2 mb-1 h-px bg-[var(--nav-line)]" />
                    <DropdownMenu.Item asChild className={itemClass}>
                        <Link to="/profile"><UserRound className="size-4" aria-hidden="true" />Your profile</Link>
                    </DropdownMenu.Item>
                    {isBuyer && (
                        <>
                            <DropdownMenu.Item asChild className={itemClass}>
                                <Link to="/orders"><Package className="size-4" aria-hidden="true" />Purchase history</Link>
                            </DropdownMenu.Item>
                            <DropdownMenu.Item asChild className={itemClass}>
                                <Link to="/seller-application"><Store className="size-4" aria-hidden="true" />Seller application</Link>
                            </DropdownMenu.Item>
                        </>
                    )}
                    {isSeller && (
                        <DropdownMenu.Item asChild className={itemClass}>
                            <Link to="/seller/store"><ShoppingBag className="size-4" aria-hidden="true" />My Store</Link>
                        </DropdownMenu.Item>
                    )}
                    <DropdownMenu.Item asChild className={itemClass}>
                        <Link to="/settings"><Settings className="size-4" aria-hidden="true" />Settings</Link>
                    </DropdownMenu.Item>
                    <DropdownMenu.Separator className="mx-2 my-1 h-px bg-[var(--nav-line)]" />
                    <DropdownMenu.Item className={itemClass} onSelect={() => { void logout(); }}>
                        <LogOut className="size-4" aria-hidden="true" />Sign out
                    </DropdownMenu.Item>
                </DropdownMenu.Content>
            </DropdownMenu.Portal>
        </DropdownMenu.Root>
    );
}
