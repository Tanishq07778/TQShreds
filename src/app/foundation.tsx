import { StyleSheet, Text, View } from 'react-native';

export default function FoundationRoute() {
  return (
    <View style={styles.container}>
      <Text accessibilityRole="header">TQ Shreds foundation</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
});
