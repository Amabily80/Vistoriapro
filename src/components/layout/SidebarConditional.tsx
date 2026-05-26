'use client';
import { usePathname } from 'next/navigation';
import Sidebar from './Sidebar';

export default function SidebarConditional() {
  const pathname = usePathname();
  if (pathname.startsWith('/portal')) return null;
  return <Sidebar />;
}
