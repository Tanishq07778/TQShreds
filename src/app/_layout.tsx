import { StyleSheet, StatusBar, View } from 'react-native';
import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { NavigationBar } from 'expo-navigation-bar';

import { migrateDbIfNeeded, DATABASE_NAME } from '../lib/database';
import { DrawerHost, DrawerProvider } from '../lib/drawer';
import { ThemeProvider, useTheme } from '../lib/theme';

function AppNavigator() {
  const { colors, isDark } = useTheme();

  return (
    <>
      {/* Edge-to-edge Android: system bar backgrounds follow the screen
          content, so only the icon/button contrast needs to be driven here. */}
      <StatusBar barStyle={colors.statusBar} animated />
      <NavigationBar style={isDark ? 'dark' : 'light'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      />
    </>
  );
}

export default function RootLayout() {
  return (
    <SQLiteProvider databaseName={DATABASE_NAME} onInit={migrateDbIfNeeded}>
      <ThemeProvider>
        <DrawerProvider>
          <View style={styles.root}>
            <AppNavigator />
            <DrawerHost />
          </View>
        </DrawerProvider>
      </ThemeProvider>
    </SQLiteProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
