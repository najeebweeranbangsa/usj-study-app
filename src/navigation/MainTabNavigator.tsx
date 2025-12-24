import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Feather } from '@expo/vector-icons';
import HomeScreen from '../screens/HomeScreen';
import LibraryScreen from '../screens/LibraryScreen';
import SettingsScreen from '../screens/SettingsScreen';
import NoteUploadScreen from '../screens/NoteUploadScreen';
import { View, Text } from 'react-native';

const Tab = createBottomTabNavigator();

// Placeholder for Stats screen
const StatsScreen = () => (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <Text>Stats Screen Coming Soon</Text>
    </View>
);

export default function MainTabNavigator() {
    return (
        <Tab.Navigator
            screenOptions={({ route }) => ({
                headerShown: false,
                tabBarShowLabel: true,
                tabBarActiveTintColor: '#5B50F6',
                tabBarInactiveTintColor: '#A0A0A0',
                tabBarStyle: {
                    height: 80,
                    paddingBottom: 20,
                    paddingTop: 10,
                    backgroundColor: '#FFF',
                    borderTopWidth: 1,
                    borderTopColor: '#F0F2F5',
                },
                tabBarLabelStyle: {
                    fontSize: 10,
                    fontWeight: 'bold',
                    marginTop: 4,
                },
                tabBarIcon: ({ color, size, focused }) => {
                    let iconName: any;

                    if (route.name === 'HomeTab') {
                        iconName = 'home';
                    } else if (route.name === 'LibraryTab') {
                        iconName = 'book';
                    } else if (route.name === 'StudyTab') {
                        iconName = 'zap';
                    } else if (route.name === 'StatsTab') {
                        iconName = 'bar-chart';
                    } else if (route.name === 'SettingsTab') {
                        iconName = 'settings';
                    }

                    return <Feather name={iconName} size={24} color={color} />;
                },
            })}
        >
            <Tab.Screen
                name="HomeTab"
                component={HomeScreen}
                options={{ title: 'HOME' }}
            />
            <Tab.Screen
                name="LibraryTab"
                component={LibraryScreen}
                options={{ title: 'LIBRARY' }}
            />
            <Tab.Screen
                name="StudyTab"
                component={NoteUploadScreen} // Or maybe just a placeholder if they upload via modal
                options={{ title: 'STUDY' }}
            />
            <Tab.Screen
                name="StatsTab"
                component={StatsScreen}
                options={{ title: 'STATS' }}
            />
            <Tab.Screen
                name="SettingsTab"
                component={SettingsScreen}
                options={{ title: 'SETTINGS' }}
            />
        </Tab.Navigator>
    );
}
