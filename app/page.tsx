import { AppProvider } from "@/components/AppProvider";
import { Shell } from "@/components/Shell";
import { config } from "@/lib/config";

export default function Home() {
  return (
    <AppProvider>
      <h1 className="sr">{config.appName}</h1>
      <Shell />
    </AppProvider>
  );
}
