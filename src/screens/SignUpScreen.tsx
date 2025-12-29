import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert, StyleSheet, ActivityIndicator, Image } from 'react-native';
import { supabase } from '../services/supabase';
import { useNavigation } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';

export default function SignUpScreen() {
    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const navigation = useNavigation();

    const validateInput = () => {
        const trimmedFullName = fullName.trim();
        const trimmedEmail = email.trim();
        const trimmedPassword = password.trim();

        if (!trimmedFullName || !trimmedEmail || !trimmedPassword) {
            Alert.alert('Missing Fields', 'Please fill in all fields.');
            return false;
        }
        if (trimmedPassword.length < 6) {
            Alert.alert('Weak Password', 'Password should be at least 6 characters.');
            return false;
        }
        // Basic email validation
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(trimmedEmail)) {
            Alert.alert('Invalid Email', 'Please enter a valid email address.');
            return false;
        }
        return true;
    };

    async function signUpWithEmail() {
        if (!validateInput()) return;

        setLoading(true);
        const trimmedEmail = email.trim();
        const trimmedPassword = password.trim();
        const trimmedFullName = fullName.trim();

        console.log("Attempting sign up with:", trimmedEmail);

        // Minimal signup first to test connectivity and config
        const {
            data: { session },
            error,
        } = await supabase.auth.signUp({
            email: trimmedEmail,
            password: trimmedPassword,
            options: {
                data: {
                    full_name: trimmedFullName,
                },
            },
        });

        console.log("Signup result:", { session, error });

        if (error) {
            if (error.message.includes('rate limit')) {
                Alert.alert('Rate Limit Exceeded', 'Too many requests. Please try again later.');
            } else if (error.message.includes('confirmation email')) {
                Alert.alert('Email Service Error', 'Unable to send confirmation email. usage limit may have been reached on the server.');
            } else if (error.message.includes('is invalid')) {
                Alert.alert('Invalid Email Domain', 'The email domain might be blocked or invalid. Please try a real email address (e.g., gmail.com).');
            } else {
                Alert.alert('Signup Error', error.message);
            }
        } else if (session) {
            Alert.alert('Success', 'Account created!');
        } else {
            Alert.alert('Check Inbox', 'Please check your inbox for verification.');
        }

        setLoading(false);
    }

    return (
        <View style={styles.container}>
            <Image
                source={require('../../assets/icon.png')}
                style={styles.logo}
            />
            <Text style={styles.title}>Create Account</Text>
            <View style={styles.inputContainer}>
                <TextInput
                    style={styles.input}
                    placeholder="Full Name"
                    onChangeText={(text) => setFullName(text)}
                    value={fullName}
                />
                <TextInput
                    style={styles.input}
                    placeholder="Email"
                    onChangeText={(text) => setEmail(text)}
                    value={email}
                    autoCapitalize="none"
                />
                <View style={styles.passwordContainer}>
                    <TextInput
                        style={styles.passwordInput}
                        placeholder="Password"
                        onChangeText={(text) => setPassword(text)}
                        value={password}
                        secureTextEntry={!showPassword}
                        autoCapitalize="none"
                    />
                    <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeIcon}>
                        <Feather name={showPassword ? "eye" : "eye-off"} size={20} color="gray" />
                    </TouchableOpacity>
                </View>
            </View>
            <View style={styles.buttonContainer}>
                <TouchableOpacity style={styles.button} onPress={signUpWithEmail} disabled={loading}>
                    {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Sign Up</Text>}
                </TouchableOpacity>
                <TouchableOpacity style={styles.linkButton} onPress={() => navigation.goBack()}>
                    <Text style={styles.linkText}>Already have an account? Login</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'center',
        padding: 20,
        backgroundColor: '#f5f5f5',
    },
    logo: {
        width: 100,
        height: 100,
        marginBottom: 20,
        borderRadius: 20,
        alignSelf: 'center',
    },
    title: {
        fontSize: 28,
        fontWeight: 'bold',
        marginBottom: 40,
        textAlign: 'center',
        color: '#333',
    },
    inputContainer: {
        marginBottom: 20,
    },
    input: {
        backgroundColor: '#fff',
        padding: 15,
        borderRadius: 10,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: '#ddd',
    },
    passwordContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fff',
        borderRadius: 10,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: '#ddd',
    },
    passwordInput: {
        flex: 1,
        padding: 15,
    },
    eyeIcon: {
        padding: 10,
    },
    buttonContainer: {
        alignItems: 'center',
    },
    button: {
        backgroundColor: '#007AFF',
        padding: 15,
        borderRadius: 10,
        width: '100%',
        alignItems: 'center',
        marginBottom: 10,
    },
    buttonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: 'bold',
    },
    linkButton: {
        padding: 10,
    },
    linkText: {
        color: '#007AFF',
        fontSize: 14,
    },
});
