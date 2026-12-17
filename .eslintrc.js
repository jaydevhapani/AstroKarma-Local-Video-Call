module.exports = {
  root: true,
  extends: '@react-native',
  rules: {
    // Theme- and state-dependent values have to be inline; everything static is in StyleSheet.
    'react-native/no-inline-styles': 'off',
    'react/react-in-jsx-scope': 'off',
  },
};
