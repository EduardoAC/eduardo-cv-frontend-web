import { permanentRedirect } from 'next/navigation';

export default function FrontendProfilePage() {
  permanentRedirect('/profile/v2/frontend');
}
