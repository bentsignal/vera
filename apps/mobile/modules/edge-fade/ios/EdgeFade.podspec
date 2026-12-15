Pod::Spec.new do |s|
  s.name           = 'EdgeFade'
  s.version        = '1.0.0'
  s.summary        = 'Fades a scroll view out at its edges with a gradient mask.'
  s.author         = 'Vera'
  s.homepage       = 'https://vera.chat'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.swift_version  = '5.9'

  s.dependency 'ExpoModulesCore'

  s.source_files = '**/*.swift'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }
end
