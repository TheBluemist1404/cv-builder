import { createFileRoute } from '@tanstack/react-router';
import Library from '@/cv/library/Library';

export const Route = createFileRoute('/my-cvs')({ component: Library });
