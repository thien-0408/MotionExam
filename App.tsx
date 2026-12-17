import React, {useState} from 'react';
import {Pressable, SafeAreaView, StatusBar, StyleSheet, Text, View} from 'react-native';
import ProductManagerScreen from './src/screens/ProductManagerScreen';
import MotionLabScreen from './src/screens/MotionLabScreen';

type Screen = 'products' | 'motion';

export default function App() {
  const [screen, setScreen] = useState<Screen>('products');
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor="#f5f7fb" />
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>MOTION EXAM · INVENTORY</Text>
          <Text style={styles.heading}>{screen === 'products' ? 'Product Manager' : 'Motion Lab'}</Text>
        </View>
      </View>
      <View style={styles.content}>
        {screen === 'products' ? <ProductManagerScreen /> : <MotionLabScreen />}
      </View>
      <View style={styles.tabBar}>
        <Pressable style={styles.tabButton} onPress={() => setScreen('products')}>
          <Text style={[styles.tabIcon, screen === 'products' && styles.tabSelected]}>--</Text>
          <Text style={[styles.tabText, screen === 'products' && styles.tabSelected]}>Products</Text>
        </Pressable>
        <Pressable style={styles.tabButton} onPress={() => setScreen('motion')}>
          <Text style={[styles.tabIcon, screen === 'motion' && styles.tabSelected]}>---</Text>
          <Text style={[styles.tabText, screen === 'motion' && styles.tabSelected]}>Motion</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: '#fff'},
  header: {padding: 16},
  eyebrow: {fontSize: 12, marginBottom: 4},
  heading: {fontSize: 22, fontWeight: 'bold'},
  content: {flex: 1},
  tabBar: {height: 52, flexDirection: 'row', borderTopWidth: 1, borderColor: '#ccc'},
  tabButton: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  tabIcon: {fontSize: 16},
  tabText: {fontSize: 12},
  tabSelected: {color: '#2457c5', fontWeight: 'bold'},
});
