import { permanentRedirect } from 'next/navigation';

export default function FrontendProfileRedirectPage() {
  permanentRedirect('/profile/v2/frontend');
}
