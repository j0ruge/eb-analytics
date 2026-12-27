import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { initializeDatabase } from "../src/db/client";
import { AuthProvider } from "../src/contexts/AuthProvider";
import { SyncProvider } from "../src/contexts/SyncProvider";
import { ThemeProvider } from "../src/theme/ThemeProvider";
import { useTheme } from "../src/hooks/useTheme";
import { registerE2EHarness } from "../src/testing/e2eHarness";

function RootStack() {
  const { theme, colorScheme } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <>
      {/* The header is blue: light icons over the dark blue, dark icons over the light one. */}
      <StatusBar style={colorScheme === "dark" ? "dark" : "light"} />
      <Stack
        screenOptions={{
          headerStyle: {
            backgroundColor: theme.colors.primary,
          },
          headerTintColor: theme.colors.background,
          headerTitleStyle: {
            fontWeight: "bold",
          },
          // Android draws behind the navigation bar; the tab bar already handles it for the tabs.
          contentStyle: {
            backgroundColor: theme.colors.surface,
            paddingBottom: insets.bottom,
          },
          animation: "slide_from_right",
        }}
      >
        <Stack.Screen
          name="(tabs)"
          options={{ headerShown: false, contentStyle: undefined }}
        />
        <Stack.Screen name="lesson/new" options={{ title: "Nova Aula" }} />
        <Stack.Screen
          name="lesson/[id]"
          options={{ title: "Detalhes da Aula" }}
        />
        <Stack.Screen
          name="professors/new"
          options={{ title: "Novo Professor" }}
        />
        <Stack.Screen
          name="professors/[id]"
          options={{ title: "Editar Professor" }}
        />
        <Stack.Screen name="series/new" options={{ title: "Nova Série" }} />
        <Stack.Screen
          name="series/[id]"
          options={{ title: "Detalhes da Série" }}
        />
        <Stack.Screen name="topics/new" options={{ title: "Nova Lição" }} />
        <Stack.Screen
          name="topics/[id]"
          options={{ title: "Detalhes da Lição" }}
        />
        <Stack.Screen name="settings" options={{ title: "Configurações" }} />
        <Stack.Screen name="login" options={{ title: "Entrar" }} />
        <Stack.Screen name="register" options={{ title: "Criar Conta" }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  useEffect(() => {
    initializeDatabase()
      .then(() => registerE2EHarness())
      .catch((err) => console.error("DB Init Error:", err));
  }, []);

  return (
    <AuthProvider>
      <SyncProvider>
        <ThemeProvider>
          <RootStack />
        </ThemeProvider>
      </SyncProvider>
    </AuthProvider>
  );
}
